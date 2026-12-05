import { createHash, randomBytes } from 'node:crypto';
import { setTimeout as esperar } from 'node:timers/promises';
import { Injectable, Logger } from '@nestjs/common';
import { hash, verify } from '@node-rs/argon2';
import type { Login, Registro, Restablecer, Sesion } from '@padelpro/shared';
import { Prisma, type Usuario } from '@prisma/client';
import { jwtVerify, SignJWT } from 'jose';
import { ErrorApi } from '../../common/error-api';
import { LimiteIntentos } from '../../common/limite-intentos';
import { PrismaService } from '../../common/prisma.service';
import type { UsuarioSesion } from '../../common/sesion';
import { informarError } from '../../common/sentry';
import { CorreoService } from '../correo/correo.service';

// Valores fijos de docs/sdd.md sección 3.
const DURACION_CREDENCIAL = '15m';
export const DURACION_COOKIE_MS = 30 * 24 * 60 * 60_000;
const DURACION_ENLACE_MS = 60 * 60_000;
const LIMITE = { maximo: 10, ventanaMs: 15 * 60_000 };
// shortcut: piso fijo para /auth/recuperar; si Gmail tarda más que esto, la demora delata que la
// cuenta existe. Cambiarlo si hace falta: mandar el mail en segundo plano con waitUntil de Vercel.
export const PISO_RECUPERAR_MS = 1500;

// Las credenciales son 32 bytes al azar: alcanza con SHA-256, sin sal ni Argon2 (EC-47).
const huella = (token: string): string => createHash('sha256').update(token).digest('hex');
const tokenNuevo = (): string => randomBytes(32).toString('base64url');

const noAutenticado = (): ErrorApi =>
  new ErrorApi('NO_AUTENTICADO', 'Tu sesión venció. Ingresá de nuevo.');
const cuentaSuspendida = (): ErrorApi =>
  new ErrorApi('CUENTA_SUSPENDIDA', 'Tu cuenta está suspendida. Escribile al administrador.');
const enlaceVencido = (): ErrorApi =>
  new ErrorApi('ENLACE_VENCIDO', 'El enlace venció o ya se usó. Pedí uno nuevo.');

export interface SesionAbierta {
  sesion: Sesion;
  cookie: string;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly clave: Uint8Array;
  private hashFicticio?: Promise<string>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly limite: LimiteIntentos,
    private readonly correo: CorreoService,
  ) {
    const secreto = process.env.JWT_ACCESS_SECRET;
    if (!secreto) throw new Error('Falta JWT_ACCESS_SECRET.');
    this.clave = new TextEncoder().encode(secreto);
  }

  async registrar(datos: Registro, ip: string): Promise<SesionAbierta> {
    await this.limite.registrar('registro', ip, LIMITE);
    const { password, ...resto } = datos;
    const usuario = await this.prisma.usuario
      .create({ data: { ...resto, passwordHash: await hash(password) } })
      .catch((error: unknown) => {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
          throw new ErrorApi('EMAIL_EN_USO', 'Ya hay una cuenta con ese mail. Probá ingresar.');
        }
        throw error;
      });
    return this.abrirSesion(usuario);
  }

  async ingresar(datos: Login, ip: string): Promise<SesionAbierta> {
    await this.limite.registrar('login', ip, LIMITE);
    const usuario = await this.prisma.usuario.findUnique({ where: { email: datos.email } });
    // Sin cuenta se verifica igual contra un hash cualquiera: el tiempo no delata si el mail existe.
    this.hashFicticio ??= hash(tokenNuevo());
    const correcta = await verify(
      usuario?.passwordHash ?? (await this.hashFicticio),
      datos.password,
    );
    if (!usuario || !correcta) {
      throw new ErrorApi('CREDENCIALES_INVALIDAS', 'El mail o la contraseña no son correctos.');
    }
    // Recién con la contraseña correcta se dice que está suspendida, para no delatar cuentas.
    if (usuario.suspendidoEn) throw cuentaSuspendida();
    return this.abrirSesion(usuario);
  }

  // Rotación: cada cookie sirve una vez. Solo la rotación marca revocada_en (logout y restablecer
  // borran la fila), así que una cookie revocada es una copia robada o repetida: se cierran todas
  // las sesiones del usuario, porque la tabla no guarda a qué cadena de renovaciones pertenece.
  async renovar(cookie: string | undefined): Promise<SesionAbierta> {
    if (!cookie) throw noAutenticado();
    const ahora = new Date();
    const sesion = await this.prisma.sesion.findUnique({
      where: { tokenHash: huella(cookie) },
      include: { usuario: true },
    });
    if (!sesion || sesion.venceEn <= ahora) throw noAutenticado();
    const usada =
      sesion.revocadaEn !== null ||
      // El WHERE con revocada_en IS NULL hace que, de dos pedidos a la vez, solo uno renueve.
      (
        await this.prisma.sesion.updateMany({
          where: { id: sesion.id, revocadaEn: null },
          data: { revocadaEn: ahora },
        })
      ).count === 0;
    if (usada) {
      await this.prisma.sesion.updateMany({
        where: { usuarioId: sesion.usuarioId, revocadaEn: null },
        data: { revocadaEn: ahora },
      });
      throw noAutenticado();
    }
    if (sesion.usuario.suspendidoEn) throw cuentaSuspendida();
    return this.abrirSesion(sesion.usuario);
  }

  async cerrar(cookie: string | undefined): Promise<void> {
    if (cookie) await this.prisma.sesion.deleteMany({ where: { tokenHash: huella(cookie) } });
  }

  // Responde igual exista o no el mail: mismo resultado y un tiempo mínimo parejo.
  async pedirRecuperacion(email: string, ip: string): Promise<void> {
    await this.limite.registrar('recuperar', ip, LIMITE);
    const inicio = Date.now();
    const usuario = await this.prisma.usuario.findUnique({ where: { email } });
    if (usuario) {
      try {
        const token = tokenNuevo();
        await this.prisma.tokenRecuperacion.create({
          data: {
            usuarioId: usuario.id,
            tokenHash: huella(token),
            venceEn: new Date(Date.now() + DURACION_ENLACE_MS),
          },
        });
        const enlace = `${process.env.APP_URL ?? ''}/restablecer?token=${token}`;
        await this.correo.enviarRecuperacion(usuario.email, enlace);
      } catch (error) {
        // Un error solo cuando la cuenta existe la delataría: se informa sin datos y se responde igual.
        const tipo = error instanceof Error ? error.constructor.name : typeof error;
        this.logger.error(`No se pudo enviar el mail de recuperación (${tipo})`);
        await informarError(error);
      }
    }
    await esperar(Math.max(0, PISO_RECUPERAR_MS - (Date.now() - inicio)));
  }

  async restablecer(datos: Restablecer): Promise<void> {
    const ahora = new Date();
    const fila = await this.prisma.tokenRecuperacion.findUnique({
      where: { tokenHash: huella(datos.token) },
    });
    if (!fila || fila.usadoEn || fila.venceEn <= ahora) throw enlaceVencido();
    const passwordHash = await hash(datos.password);
    await this.prisma.$transaction(async (tx) => {
      // El WHERE con usado_en IS NULL impide que dos pedidos a la vez usen el mismo enlace.
      const { count } = await tx.tokenRecuperacion.updateMany({
        where: { id: fila.id, usadoEn: null },
        data: { usadoEn: ahora },
      });
      if (count === 0) throw enlaceVencido();
      // Los otros enlaces pendientes de la cuenta también dejan de servir.
      await tx.tokenRecuperacion.updateMany({
        where: { usuarioId: fila.usuarioId, usadoEn: null },
        data: { usadoEn: ahora },
      });
      await tx.usuario.update({ where: { id: fila.usuarioId }, data: { passwordHash } });
      await tx.sesion.deleteMany({ where: { usuarioId: fila.usuarioId } });
    });
  }

  // Para la guardia de sesión: valida la credencial sin consultar la base (ADR-08: una suspensión
  // deja afuera al dueño en 15 minutos como máximo, cuando la credencial vence).
  async leerCredencial(token: string): Promise<UsuarioSesion> {
    try {
      const { payload } = await jwtVerify(token, this.clave, { algorithms: ['HS256'] });
      if (typeof payload.sub === 'string' && (payload.rol === 'DUENO' || payload.rol === 'ADMIN')) {
        return { id: payload.sub, rol: payload.rol };
      }
    } catch {
      // Firma inválida, vencida o mal formada: todas responden igual.
    }
    throw noAutenticado();
  }

  private async abrirSesion(usuario: Usuario): Promise<SesionAbierta> {
    const cookie = tokenNuevo();
    const ahora = Date.now();
    // Las filas vencidas del usuario no sirven más: se borran acá para que la tabla no crezca.
    await this.prisma.sesion.deleteMany({
      where: { usuarioId: usuario.id, venceEn: { lt: new Date(ahora) } },
    });
    await this.prisma.sesion.create({
      data: {
        usuarioId: usuario.id,
        tokenHash: huella(cookie),
        venceEn: new Date(ahora + DURACION_COOKIE_MS),
      },
    });
    const { id, rol, nombre, apellido, email, telefono } = usuario;
    const accessToken = await new SignJWT({ rol })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(id)
      .setIssuedAt()
      .setExpirationTime(DURACION_CREDENCIAL)
      .sign(this.clave);
    return {
      cookie,
      sesion: { accessToken, usuario: { id, rol, nombre, apellido, email, telefono } },
    };
  }
}

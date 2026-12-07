import { randomBytes, randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { hash } from '@node-rs/argon2';
import { LimiteIntentos } from '../../common/limite-intentos';
import { AuthService, type SesionAbierta } from '../auth/auth.service';
import { codigoPublicoNuevo } from '../torneos/torneos.service';
import { datosDemo } from './demo.datos';
import { DemoRepositorio } from './demo.repositorio';

const LIMITE = { maximo: 5, ventanaMs: 60 * 60_000 };
const DURACION_MS = 24 * 60 * 60_000;

@Injectable()
export class DemoService {
  // Hash de una clave al azar que nadie conoce: a la demo se entra solo por POST /demo.
  private hashInusable?: Promise<string>;

  constructor(
    private readonly repo: DemoRepositorio,
    private readonly auth: AuthService,
    private readonly limite: LimiteIntentos,
  ) {}

  async crear(ip: string, ahora = new Date()): Promise<SesionAbierta> {
    await this.limite.registrar('demo', ip, LIMITE);
    this.hashInusable ??= hash(randomBytes(32).toString('base64url'));
    const id = randomUUID();
    const usuario = await this.repo.reemplazarVencidas(
      {
        id,
        nombre: 'Demo',
        apellido: 'PadelPro',
        email: `demo-${randomBytes(6).toString('hex')}@demo.padelpro`,
        passwordHash: await this.hashInusable,
        demoHasta: new Date(ahora.getTime() + DURACION_MS),
      },
      datosDemo(id, ahora, {
        id: randomUUID,
        codigo: codigoPublicoNuevo,
        sufijo: () => randomBytes(3).toString('hex'),
      }),
      ahora,
    );
    return this.auth.abrirSesion(usuario);
  }
}

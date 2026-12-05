import { createHash } from 'node:crypto';
import { Controller, Get, Logger, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { respuestaErrorSchema, sesionSchema } from '@padelpro/shared';
import { PrismaClient } from '@prisma/client';
import { SignJWT } from 'jose';
import { AppModule } from '../../src/app.module';
import { configurarApp } from '../../src/common/configurar-app';
import { UsuarioActual, type UsuarioSesion } from '../../src/common/sesion';
import { CorreoService } from '../../src/modules/correo/correo.service';

// Contra padelpro_test. Datos inventados. El correo se reemplaza por un doble que guarda los enlaces.
process.env.JWT_ACCESS_SECRET = 'secreto-de-prueba';
process.env.APP_URL = 'https://padelpro.test';

@Controller('prueba-sesion')
class PruebaSesionController {
  @Get()
  ver(@UsuarioActual() usuario: UsuarioSesion): UsuarioSesion {
    return usuario;
  }
}

const prisma = new PrismaClient();
const enviados: { destino: string; enlace: string }[] = [];
let app: INestApplication;
let base: string;

const datosDueno = {
  nombre: 'Ana',
  apellido: 'Inventada',
  email: 'ana@ejemplo.test',
  password: 'clave-segura-1',
};

interface Resultado {
  status: number;
  cuerpo: unknown;
  cookie?: string;
  setCookie: string[];
}

async function pedir(
  ruta: string,
  opciones: { cuerpo?: unknown; cookie?: string; credencial?: string; metodo?: string } = {},
): Promise<Resultado> {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (opciones.cookie) headers.cookie = `refresh_token=${opciones.cookie}`;
  if (opciones.credencial) headers.authorization = `Bearer ${opciones.credencial}`;
  const r = await fetch(`${base}${ruta}`, {
    method: opciones.metodo ?? 'POST',
    headers,
    body: opciones.cuerpo === undefined ? undefined : JSON.stringify(opciones.cuerpo),
  });
  const texto = await r.text();
  const setCookie = r.headers.getSetCookie();
  const cookie = /^refresh_token=([^;]*)/.exec(setCookie[0] ?? '')?.[1];
  return { status: r.status, cuerpo: texto ? JSON.parse(texto) : undefined, cookie, setCookie };
}

const codigo = (r: Resultado): string => respuestaErrorSchema.parse(r.cuerpo).error.code;
const registrar = (): Promise<Resultado> => pedir('/auth/registro', { cuerpo: datosDueno });
const tokenDelEnlace = (): string =>
  new URL(enviados[enviados.length - 1].enlace).searchParams.get('token')!;

beforeAll(async () => {
  const modulo = await Test.createTestingModule({
    imports: [AppModule],
    controllers: [PruebaSesionController],
  })
    .overrideProvider(CorreoService)
    .useValue({
      enviarRecuperacion: (destino: string, enlace: string) => {
        enviados.push({ destino, enlace });
        return Promise.resolve();
      },
    })
    .compile();
  app = modulo.createNestApplication();
  configurarApp(app);
  await app.listen(0);
  base = `${await app.getUrl()}/api/v1`;
});

beforeEach(async () => {
  enviados.length = 0;
  await prisma.$executeRawUnsafe('TRUNCATE usuarios CASCADE');
  await prisma.$executeRawUnsafe('TRUNCATE intentos');
});

afterAll(async () => {
  await prisma.$executeRawUnsafe('TRUNCATE usuarios CASCADE');
  await prisma.$executeRawUnsafe('TRUNCATE intentos');
  await prisma.$disconnect();
  await app.close();
});

describe('POST /auth/registro', () => {
  it('crea la cuenta, inicia la sesión y deja la cookie de renovación acotada', async () => {
    const r = await registrar();
    expect(r.status).toBe(201);
    const sesion = sesionSchema.parse(r.cuerpo);
    expect(sesion.usuario).toMatchObject({ rol: 'DUENO', email: datosDueno.email, telefono: null });
    expect(r.setCookie[0]).toMatch(/HttpOnly/);
    expect(r.setCookie[0]).toMatch(/SameSite=Strict/);
    expect(r.setCookie[0]).toMatch(/Path=\/api\/v1\/auth/);
    expect(r.setCookie[0]).toMatch(/Max-Age=2592000/);
  });

  it('EC-47: guarda la contraseña con Argon2 y la cookie solo como huella', async () => {
    const r = await registrar();
    const usuario = await prisma.usuario.findUniqueOrThrow({ where: { email: datosDueno.email } });
    expect(usuario.passwordHash).toMatch(/^\$argon2id\$/);
    const sesiones = await prisma.sesion.findMany();
    expect(sesiones).toHaveLength(1);
    expect(sesiones[0].tokenHash).toBe(createHash('sha256').update(r.cookie!).digest('hex'));
  });

  it('con un mail repetido, aunque cambien las mayúsculas, responde EMAIL_EN_USO', async () => {
    await registrar();
    const r = await pedir('/auth/registro', {
      cuerpo: { ...datosDueno, email: 'ANA@ejemplo.test' },
    });
    expect(r.status).toBe(409);
    expect(codigo(r)).toBe('EMAIL_EN_USO');
  });

  it('con datos inválidos responde VALIDACION', async () => {
    const r = await pedir('/auth/registro', { cuerpo: { ...datosDueno, password: 'corta' } });
    expect(r.status).toBe(400);
    expect(codigo(r)).toBe('VALIDACION');
  });
});

describe('POST /auth/login', () => {
  it('ingresa con mail y contraseña, sin importar las mayúsculas del mail', async () => {
    await registrar();
    const r = await pedir('/auth/login', {
      cuerpo: { email: 'Ana@Ejemplo.test', password: datosDueno.password },
    });
    expect(r.status).toBe(200);
    expect(sesionSchema.parse(r.cuerpo).usuario.email).toBe(datosDueno.email);
    expect(r.cookie).toBeTruthy();
  });

  it('contraseña incorrecta y mail inexistente responden igual: CREDENCIALES_INVALIDAS', async () => {
    await registrar();
    const mala = await pedir('/auth/login', {
      cuerpo: { email: datosDueno.email, password: 'otra-clave-1' },
    });
    const nadie = await pedir('/auth/login', {
      cuerpo: { email: 'nadie@ejemplo.test', password: 'otra-clave-1' },
    });
    expect([mala.status, nadie.status]).toEqual([401, 401]);
    expect(mala.cuerpo).toEqual(nadie.cuerpo);
    expect(codigo(mala)).toBe('CREDENCIALES_INVALIDAS');
  });

  it('después de 10 intentos en 15 minutos responde DEMASIADAS_PETICIONES', async () => {
    const estados: number[] = [];
    for (let i = 0; i < 11; i++) {
      const r = await pedir('/auth/login', {
        cuerpo: { email: 'nadie@ejemplo.test', password: 'x' },
      });
      estados.push(r.status);
    }
    expect(estados.slice(0, 10).every((s) => s === 401)).toBe(true);
    expect(estados[10]).toBe(429);
  });
});

describe('cuenta suspendida', () => {
  it('una cuenta suspendida no puede ingresar ni renovar su sesión', async () => {
    const { cookie } = await registrar();
    await prisma.usuario.update({
      where: { email: datosDueno.email },
      data: { suspendidoEn: new Date() },
    });

    const login = await pedir('/auth/login', {
      cuerpo: { email: datosDueno.email, password: datosDueno.password },
    });
    expect(login.status).toBe(403);
    expect(codigo(login)).toBe('CUENTA_SUSPENDIDA');

    const renovar = await pedir('/auth/refresh', { cookie });
    expect(renovar.status).toBe(403);
    expect(codigo(renovar)).toBe('CUENTA_SUSPENDIDA');
    expect(renovar.cookie).toBeUndefined();
  });

  it('con la contraseña incorrecta no revela que está suspendida', async () => {
    await registrar();
    await prisma.usuario.update({
      where: { email: datosDueno.email },
      data: { suspendidoEn: new Date() },
    });
    const r = await pedir('/auth/login', {
      cuerpo: { email: datosDueno.email, password: 'otra-clave-1' },
    });
    expect(codigo(r)).toBe('CREDENCIALES_INVALIDAS');
  });
});

describe('POST /auth/refresh', () => {
  it('renueva la credencial y cambia la cookie', async () => {
    const { cookie } = await registrar();
    const r = await pedir('/auth/refresh', { cookie });
    expect(r.status).toBe(200);
    expect(sesionSchema.parse(r.cuerpo).usuario.email).toBe(datosDueno.email);
    expect(r.cookie).toBeTruthy();
    expect(r.cookie).not.toBe(cookie);
  });

  it('una cookie de renovación ya usada no sirve otra vez, y anula las sesiones de la cuenta', async () => {
    const primera = await registrar();
    const segunda = await pedir('/auth/refresh', { cookie: primera.cookie });
    expect(segunda.status).toBe(200);

    const repetida = await pedir('/auth/refresh', { cookie: primera.cookie });
    expect(repetida.status).toBe(401);
    expect(codigo(repetida)).toBe('NO_AUTENTICADO');

    // La copia robada no deja al ladrón adentro: la cookie nueva también deja de servir.
    const nueva = await pedir('/auth/refresh', { cookie: segunda.cookie });
    expect(nueva.status).toBe(401);
  });

  it('dos renovaciones a la vez con la misma cookie: a lo sumo una funciona', async () => {
    const { cookie } = await registrar();
    const r = await Promise.all([1, 2, 3].map(() => pedir('/auth/refresh', { cookie })));
    expect(r.filter((x) => x.status === 200).length).toBeLessThanOrEqual(1);
  });

  it('sin cookie, con una inventada o vencida responde NO_AUTENTICADO', async () => {
    const { cookie } = await registrar();
    expect((await pedir('/auth/refresh')).status).toBe(401);
    expect((await pedir('/auth/refresh', { cookie: 'inventada' })).status).toBe(401);
    await prisma.sesion.updateMany({ data: { venceEn: new Date(Date.now() - 1000) } });
    const vencida = await pedir('/auth/refresh', { cookie });
    expect(vencida.status).toBe(401);
    expect(codigo(vencida)).toBe('NO_AUTENTICADO');
  });
});

describe('POST /auth/logout', () => {
  it('cierra la sesión: borra la cookie y ya no sirve para renovar', async () => {
    const { cookie } = await registrar();
    const r = await pedir('/auth/logout', { cookie });
    expect(r.status).toBe(204);
    expect(r.setCookie[0]).toMatch(/^refresh_token=;.*Path=\/api\/v1\/auth/);
    expect((await pedir('/auth/refresh', { cookie })).status).toBe(401);
  });

  it('sin cookie también responde 204', async () => {
    expect((await pedir('/auth/logout')).status).toBe(204);
  });
});

describe('POST /auth/recuperar', () => {
  it('pedir la recuperación responde igual exista o no el mail', async () => {
    await registrar();
    const existe = await pedir('/auth/recuperar', { cuerpo: { email: datosDueno.email } });
    const noExiste = await pedir('/auth/recuperar', { cuerpo: { email: 'nadie@ejemplo.test' } });
    expect(existe.status).toBe(204);
    expect(noExiste.status).toBe(204);
    expect(existe.cuerpo).toBeUndefined();
    expect(noExiste.cuerpo).toBeUndefined();
    expect(existe.setCookie).toEqual(noExiste.setCookie);
    // Solo se manda un mail: al que existe.
    expect(enviados).toHaveLength(1);
    expect(enviados[0].destino).toBe(datosDueno.email);
    expect(enviados[0].enlace).toMatch(/^https:\/\/padelpro\.test\/restablecer\?token=[\w-]{43}$/);
  });

  it('si el envío falla responde igual y registra el error sin el mail (EC-45)', async () => {
    await registrar();
    const errores = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    const correo = app.get(CorreoService);
    const original = correo.enviarRecuperacion;
    correo.enviarRecuperacion = () => Promise.reject(new Error('Gmail caído'));
    try {
      const r = await pedir('/auth/recuperar', { cuerpo: { email: datosDueno.email } });
      expect(r.status).toBe(204);
      expect(errores).toHaveBeenCalled();
      expect(JSON.stringify(errores.mock.calls)).not.toContain('ejemplo.test');
    } finally {
      correo.enviarRecuperacion = original;
      errores.mockRestore();
    }
  });

  it('EC-47: el enlace se guarda solo como huella y vence en una hora', async () => {
    await registrar();
    const antes = Date.now();
    await pedir('/auth/recuperar', { cuerpo: { email: datosDueno.email } });
    const [fila] = await prisma.tokenRecuperacion.findMany();
    expect(fila.tokenHash).toBe(createHash('sha256').update(tokenDelEnlace()).digest('hex'));
    expect(fila.venceEn.getTime() - antes).toBeGreaterThanOrEqual(60 * 60_000);
    expect(fila.venceEn.getTime() - antes).toBeLessThan(61 * 60_000);
  });
});

describe('POST /auth/restablecer', () => {
  async function pedirEnlace(): Promise<string> {
    await pedir('/auth/recuperar', { cuerpo: { email: datosDueno.email } });
    return tokenDelEnlace();
  }

  it('guarda la contraseña nueva y cierra las demás sesiones', async () => {
    const { cookie } = await registrar();
    const token = await pedirEnlace();
    const r = await pedir('/auth/restablecer', { cuerpo: { token, password: 'clave-nueva-2' } });
    expect(r.status).toBe(204);

    expect((await pedir('/auth/refresh', { cookie })).status).toBe(401);
    const vieja = await pedir('/auth/login', {
      cuerpo: { email: datosDueno.email, password: datosDueno.password },
    });
    expect(vieja.status).toBe(401);
    const nueva = await pedir('/auth/login', {
      cuerpo: { email: datosDueno.email, password: 'clave-nueva-2' },
    });
    expect(nueva.status).toBe(200);
  });

  it('un enlace ya usado responde ENLACE_VENCIDO', async () => {
    await registrar();
    const token = await pedirEnlace();
    await pedir('/auth/restablecer', { cuerpo: { token, password: 'clave-nueva-2' } });
    const r = await pedir('/auth/restablecer', { cuerpo: { token, password: 'clave-nueva-3' } });
    expect(r.status).toBe(410);
    expect(codigo(r)).toBe('ENLACE_VENCIDO');
  });

  it('un enlace vencido o inventado responde ENLACE_VENCIDO', async () => {
    await registrar();
    const token = await pedirEnlace();
    await prisma.tokenRecuperacion.updateMany({ data: { venceEn: new Date(Date.now() - 1000) } });
    const vencido = await pedir('/auth/restablecer', {
      cuerpo: { token, password: 'clave-nueva-2' },
    });
    expect(vencido.status).toBe(410);
    expect(codigo(vencido)).toBe('ENLACE_VENCIDO');
    const inventado = await pedir('/auth/restablecer', {
      cuerpo: { token: 'inventado', password: 'clave-nueva-2' },
    });
    expect(inventado.status).toBe(410);
  });
});

describe('guardia de sesión', () => {
  it('sin credencial responde NO_AUTENTICADO', async () => {
    const r = await pedir('/prueba-sesion', { metodo: 'GET' });
    expect(r.status).toBe(401);
    expect(codigo(r)).toBe('NO_AUTENTICADO');
  });

  it('con la credencial deja pasar y entrega el usuario de la sesión', async () => {
    const { cuerpo } = await registrar();
    const { accessToken, usuario } = sesionSchema.parse(cuerpo);
    const r = await pedir('/prueba-sesion', { metodo: 'GET', credencial: accessToken });
    expect(r.status).toBe(200);
    expect(r.cuerpo).toEqual({ id: usuario.id, rol: 'DUENO' });
  });

  it('una credencial vencida, o firmada con otro secreto, responde NO_AUTENTICADO', async () => {
    const firmar = (secreto: string, vence: number): Promise<string> =>
      new SignJWT({ rol: 'DUENO' })
        .setProtectedHeader({ alg: 'HS256' })
        .setSubject('00000000-0000-0000-0000-000000000000')
        .setExpirationTime(vence)
        .sign(new TextEncoder().encode(secreto));
    const ahora = Math.floor(Date.now() / 1000);
    const vencida = await firmar('secreto-de-prueba', ahora - 1);
    const ajena = await firmar('otro-secreto', ahora + 600);
    for (const credencial of [vencida, ajena]) {
      const r = await pedir('/prueba-sesion', { metodo: 'GET', credencial });
      expect(r.status).toBe(401);
      expect(codigo(r)).toBe('NO_AUTENTICADO');
    }
  });

  it('las rutas públicas siguen funcionando sin credencial', async () => {
    const r = await pedir('/salud', { metodo: 'GET' });
    expect(r.status).toBe(200);
  });
});

import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { hash } from '@node-rs/argon2';
import {
  aIsoArgentina,
  circuitoSchema,
  complejoSchema,
  cuentaDuenoSchema,
  paginaDe,
  respuestaErrorSchema,
  sesionSchema,
  torneoSchema,
} from '@padelpro/shared';
import { PrismaClient } from '@prisma/client';
import { AppModule } from '../../src/app.module';
import { configurarApp } from '../../src/common/configurar-app';

// P-08, administración de cuentas (RF-29, CU-17) contra padelpro_test. Datos inventados.
process.env.JWT_ACCESS_SECRET = 'secreto-de-prueba';

const prisma = new PrismaClient();
let app: INestApplication;
let base: string;

interface Resultado {
  status: number;
  cuerpo: unknown;
  cookie?: string;
}

async function pedir(
  metodo: string,
  ruta: string,
  opciones: { credencial?: string; cookie?: string; cuerpo?: unknown } = {},
): Promise<Resultado> {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (opciones.credencial) headers.authorization = `Bearer ${opciones.credencial}`;
  if (opciones.cookie) headers.cookie = `refresh_token=${opciones.cookie}`;
  const r = await fetch(`${base}${ruta}`, {
    method: metodo,
    headers,
    body: opciones.cuerpo === undefined ? undefined : JSON.stringify(opciones.cuerpo),
  });
  const texto = await r.text();
  const cookie = /^refresh_token=([^;]*)/.exec(r.headers.getSetCookie()[0] ?? '')?.[1];
  return { status: r.status, cuerpo: texto ? JSON.parse(texto) : undefined, cookie };
}

const error = (r: Resultado): [number, string] => [
  r.status,
  respuestaErrorSchema.parse(r.cuerpo).error.code,
];

const PASSWORD = 'clave-segura-1';
interface Cuenta {
  id: string;
  token: string;
  cookie: string;
}

async function dueno(nombre: string, email: string): Promise<Cuenta> {
  const r = await pedir('POST', '/auth/registro', {
    cuerpo: { nombre, apellido: 'Inventado', email, password: PASSWORD },
  });
  const s = sesionSchema.parse(r.cuerpo);
  return { id: s.usuario.id, token: s.accessToken, cookie: r.cookie ?? '' };
}

const ingresar = (email: string): Promise<Resultado> =>
  pedir('POST', '/auth/login', { cuerpo: { email, password: PASSWORD } });

const DIA = 86_400_000;
const enDias = (dias: number, horas = 0): string =>
  aIsoArgentina(new Date(Math.floor(Date.now() / DIA) * DIA + dias * DIA + horas * 3_600_000));

// Torneo del dueño con la inscripción abierta.
async function torneoAbierto(token: string): Promise<string> {
  const circuitoId = circuitoSchema.parse(
    (
      await pedir('POST', '/circuitos', {
        credencial: token,
        cuerpo: { nombre: 'Liga', tipoCategoria: 'PURA', valorCategoria: 7 },
      })
    ).cuerpo,
  ).id;
  const complejoId = complejoSchema.parse(
    (
      await pedir('POST', '/complejos', {
        credencial: token,
        cuerpo: { nombre: 'Club', direccion: 'Calle 123' },
      })
    ).cuerpo,
  ).id;
  await pedir('POST', `/complejos/${complejoId}/canchas`, {
    credencial: token,
    cuerpo: { nombre: 'Cancha 1' },
  });
  const { id } = torneoSchema.parse(
    (
      await pedir('POST', '/torneos', {
        credencial: token,
        cuerpo: {
          circuitoId,
          complejoId,
          nombre: 'Apertura',
          tipo: 'MASCULINO',
          cupoParejas: 3,
          inscripcionCierraEn: enDias(10),
          jornadas: [{ inicio: enDias(20, 12), fin: enDias(20, 21) }],
        },
      })
    ).cuerpo,
  );
  await pedir('POST', `/torneos/${id}/abrir-inscripcion`, { credencial: token, cuerpo: {} });
  return id;
}

const estadoDe = async (id: string): Promise<string> =>
  (await prisma.torneo.findUniqueOrThrow({ where: { id } })).estado;

const listaSchema = paginaDe(cuentaDuenoSchema);
let admin: string;
let ana: Cuenta;
let beto: Cuenta;

beforeAll(async () => {
  const modulo = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = modulo.createNestApplication();
  configurarApp(app);
  await app.listen(0);
  base = `${await app.getUrl()}/api/v1`;
  await prisma.$executeRawUnsafe('TRUNCATE usuarios CASCADE');
  await prisma.$executeRawUnsafe('TRUNCATE intentos');
  await prisma.usuario.create({
    data: {
      rol: 'ADMIN',
      nombre: 'Administrador',
      apellido: 'General',
      email: 'admin@ejemplo.test',
      passwordHash: await hash(PASSWORD),
    },
  });
  admin = sesionSchema.parse((await ingresar('admin@ejemplo.test')).cuerpo).accessToken;
  ana = await dueno('Ana', 'ana@ejemplo.test');
  beto = await dueno('Beto', 'beto@ejemplo.test');
});

afterAll(async () => {
  await prisma.$executeRawUnsafe('TRUNCATE usuarios CASCADE');
  await prisma.$executeRawUnsafe('TRUNCATE intentos');
  await prisma.$disconnect();
  await app.close();
});

describe('operaciones del administrador', () => {
  it('un dueño no puede usarlas: SIN_PERMISO', async () => {
    expect(error(await pedir('GET', '/admin/duenos', { credencial: ana.token }))).toEqual([
      403,
      'SIN_PERMISO',
    ]);
    const suspension = await pedir('PUT', `/admin/duenos/${beto.id}/suspension`, {
      credencial: ana.token,
      cuerpo: { suspendida: true },
    });
    expect(error(suspension)).toEqual([403, 'SIN_PERMISO']);
    expect((await prisma.usuario.findUniqueOrThrow({ where: { id: beto.id } })).suspendidoEn).toBe(
      null,
    );
    expect(error(await pedir('GET', '/admin/duenos'))).toEqual([401, 'NO_AUTENTICADO']);
  });

  it('GET /admin/duenos lista solo las cuentas de dueños, por página', async () => {
    const r = await pedir('GET', '/admin/duenos?page=1&pageSize=1', { credencial: admin });
    expect(r.status).toBe(200);
    const lista = listaSchema.parse(r.cuerpo);
    expect(lista).toMatchObject({ total: 2, page: 1, pageSize: 1 });
    expect(lista.data.map((c) => c.email)).toEqual(['ana@ejemplo.test']);
    expect(lista.data[0].suspendidoEn).toBe(null);
    expect(error(await pedir('GET', '/admin/duenos?pageSize=500', { credencial: admin }))).toEqual([
      400,
      'VALIDACION',
    ]);
  });

  it('una cuenta que no es de dueño, o que no existe, responde NO_ENCONTRADO', async () => {
    const adminId = (await prisma.usuario.findFirstOrThrow({ where: { rol: 'ADMIN' } })).id;
    for (const id of [adminId, crypto.randomUUID()]) {
      const r = await pedir('PUT', `/admin/duenos/${id}/suspension`, {
        credencial: admin,
        cuerpo: { suspendida: true },
      });
      expect(error(r)).toEqual([404, 'NO_ENCONTRADO']);
    }
    const sinCuerpo = await pedir('PUT', `/admin/duenos/${ana.id}/suspension`, {
      credencial: admin,
      cuerpo: {},
    });
    expect(error(sinCuerpo)).toEqual([400, 'VALIDACION']);
  });

  it('CU-17: suspender cierra sus sesiones y sus inscripciones abiertas; reactivar lo deja volver', async () => {
    const torneoAna = await torneoAbierto(ana.token);
    const torneoBeto = await torneoAbierto(beto.token);
    const segunda = await ingresar('ana@ejemplo.test');
    expect(await prisma.sesion.count({ where: { usuarioId: ana.id } })).toBe(2);

    const r = await pedir('PUT', `/admin/duenos/${ana.id}/suspension`, {
      credencial: admin,
      cuerpo: { suspendida: true },
    });
    expect(r.status).toBe(200);
    const cuenta = cuentaDuenoSchema.parse(r.cuerpo);
    expect(cuenta.suspendidoEn).not.toBe(null);

    expect(await prisma.sesion.count({ where: { usuarioId: ana.id } })).toBe(0);
    for (const cookie of [ana.cookie, segunda.cookie ?? '']) {
      expect(error(await pedir('POST', '/auth/refresh', { cookie }))).toEqual([
        401,
        'NO_AUTENTICADO',
      ]);
    }
    expect(error(await ingresar('ana@ejemplo.test'))).toEqual([403, 'CUENTA_SUSPENDIDA']);
    expect(await estadoDe(torneoAna)).toBe('INSCRIPCION_CERRADA');
    expect(await estadoDe(torneoBeto)).toBe('INSCRIPCION_ABIERTA');

    // Repetir la suspensión conserva la fecha (EC-28).
    const otra = await pedir('PUT', `/admin/duenos/${ana.id}/suspension`, {
      credencial: admin,
      cuerpo: { suspendida: true },
    });
    expect(cuentaDuenoSchema.parse(otra.cuerpo).suspendidoEn).toBe(cuenta.suspendidoEn);

    const reactivada = await pedir('PUT', `/admin/duenos/${ana.id}/suspension`, {
      credencial: admin,
      cuerpo: { suspendida: false },
    });
    expect(cuentaDuenoSchema.parse(reactivada.cuerpo).suspendidoEn).toBe(null);
    expect((await ingresar('ana@ejemplo.test')).status).toBe(200);
    expect(await estadoDe(torneoAna)).toBe('INSCRIPCION_CERRADA');
  });
});

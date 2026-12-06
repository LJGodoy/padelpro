import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  aIsoArgentina,
  circuitoSchema,
  complejoSchema,
  parejaSchema,
  respuestaErrorSchema,
  sesionSchema,
  torneoSchema,
  z,
  type Pareja,
} from '@padelpro/shared';
import { PrismaClient, type Prisma } from '@prisma/client';
import { AppModule } from '../../src/app.module';
import { configurarApp } from '../../src/common/configurar-app';

// P-07 contra padelpro_test. Datos inventados.
process.env.JWT_ACCESS_SECRET = 'secreto-de-prueba';

const prisma = new PrismaClient();
let app: INestApplication;
let base: string;

interface Resultado {
  status: number;
  cuerpo: unknown;
}

async function pedir(
  metodo: string,
  ruta: string,
  credencial?: string,
  cuerpo?: unknown,
): Promise<Resultado> {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (credencial) headers.authorization = `Bearer ${credencial}`;
  const r = await fetch(`${base}${ruta}`, {
    method: metodo,
    headers,
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
  const texto = await r.text();
  return { status: r.status, cuerpo: texto ? JSON.parse(texto) : undefined };
}

const error = (r: Resultado): [number, string] => [
  r.status,
  respuestaErrorSchema.parse(r.cuerpo).error.code,
];

const DIA = 86_400_000;
const enDias = (dias: number, horas = 0): string =>
  aIsoArgentina(new Date(Math.floor(Date.now() / DIA) * DIA + dias * DIA + horas * 3_600_000));

async function dueno(email: string): Promise<{ token: string; id: string }> {
  const r = await pedir('POST', '/auth/registro', undefined, {
    nombre: 'Ana',
    apellido: 'Inventada',
    email,
    password: 'clave-segura-1',
  });
  const s = sesionSchema.parse(r.cuerpo);
  return { token: s.accessToken, id: s.usuario.id };
}

let ana: { token: string; id: string };
let beto: { token: string; id: string };
let circuitoId: string;
let complejoId: string;

// Torneo de Ana con la inscripción abierta y cupo 3.
async function torneoAbierto(): Promise<{ id: string; codigo: string }> {
  const creado = await pedir('POST', '/torneos', ana.token, {
    circuitoId,
    complejoId,
    nombre: 'Apertura',
    tipo: 'MASCULINO',
    cupoParejas: 3,
    inscripcionCierraEn: enDias(10),
    jornadas: [{ inicio: enDias(20, 12), fin: enDias(20, 21) }],
  });
  const { id } = torneoSchema.parse(creado.cuerpo);
  const abierto = await pedir('POST', `/torneos/${id}/abrir-inscripcion`, ana.token, {});
  return { id, codigo: torneoSchema.parse(abierto.cuerpo).codigoPublico ?? '' };
}

let dni = 40_000_000;
// Pareja anotada por el link, inscripta `minutos` después de una hora fija.
async function pareja(
  torneoId: string,
  minutos: number,
  estado: 'ANOTADA' | 'CONFIRMADA' = 'ANOTADA',
): Promise<string> {
  const jugador = async (): Promise<string> => {
    dni += 1;
    const j = await prisma.jugador.create({
      data: {
        duenoId: ana.id,
        dni: String(dni),
        nombre: 'Juan',
        apellido: 'Inventado',
        sexo: 'MASCULINO',
        categoria: 7,
        telefono: `11 5555-${dni % 10_000}`,
      },
    });
    return j.id;
  };
  const [a, b] = [await jugador(), await jugador()];
  const p = await prisma.pareja.create({
    data: {
      torneoId,
      origen: 'LINK',
      estado,
      inscriptaEn: new Date(Date.UTC(2026, 10, 1, 12, minutos)),
      jugadores: {
        create: [
          { jugadorId: a, posicion: 1 },
          { jugadorId: b, posicion: 2, pago: true },
        ],
      },
    },
  });
  return p.id;
}

const listar = async (torneoId: string, token = ana.token): Promise<Pareja[]> => {
  const r = await pedir('GET', `/torneos/${torneoId}/parejas`, token);
  expect(r.status).toBe(200);
  return z.array(parejaSchema).parse(r.cuerpo);
};
const confirmar = (id: string, confirmada: boolean, token = ana.token): Promise<Resultado> =>
  pedir('PUT', `/parejas/${id}/confirmacion`, token, { confirmada });
const forzar = (id: string, data: Prisma.TorneoUpdateInput): Promise<unknown> =>
  prisma.torneo.update({ where: { id }, data });

beforeAll(async () => {
  const modulo = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = modulo.createNestApplication();
  configurarApp(app);
  await app.listen(0);
  base = `${await app.getUrl()}/api/v1`;
  await prisma.$executeRawUnsafe('TRUNCATE usuarios CASCADE');
  await prisma.$executeRawUnsafe('TRUNCATE intentos');
  ana = await dueno('ana@ejemplo.test');
  beto = await dueno('beto@ejemplo.test');
  circuitoId = circuitoSchema.parse(
    (
      await pedir('POST', '/circuitos', ana.token, {
        nombre: 'Liga',
        tipoCategoria: 'PURA',
        valorCategoria: 7,
      })
    ).cuerpo,
  ).id;
  complejoId = complejoSchema.parse(
    (await pedir('POST', '/complejos', ana.token, { nombre: 'Club', direccion: 'Calle 123' }))
      .cuerpo,
  ).id;
  await pedir('POST', `/complejos/${complejoId}/canchas`, ana.token, { nombre: 'Cancha 1' });
});

afterAll(async () => {
  await prisma.$executeRawUnsafe('TRUNCATE usuarios CASCADE');
  await prisma.$executeRawUnsafe('TRUNCATE intentos');
  await prisma.$disconnect();
  await app.close();
});

describe('GET /torneos/{id}/parejas', () => {
  it('RF-19: de la primera a la última en inscribirse, con teléfonos, confirmación y pagos', async () => {
    const t = await torneoAbierto();
    const tercera = await pareja(t.id, 30);
    const primera = await pareja(t.id, 10, 'CONFIRMADA');
    const segunda = await pareja(t.id, 20);
    const lista = await listar(t.id);
    expect(lista.map((p) => p.id)).toEqual([primera, segunda, tercera]);
    expect(lista[0]).toMatchObject({
      estado: 'CONFIRMADA',
      origen: 'LINK',
      inscriptaEn: '2026-11-01T09:10:00-03:00',
    });
    expect(lista[0].jugadores.map((j) => j.pago)).toEqual([false, true]);
    expect(lista[0].jugadores[0].jugador.telefono).toMatch(/^11 5555-/);
  });

  it('EC-25: el torneo de otro dueño, o uno que no existe, responde NO_ENCONTRADO', async () => {
    const t = await torneoAbierto();
    expect(error(await pedir('GET', `/torneos/${t.id}/parejas`, beto.token))).toEqual([
      404,
      'NO_ENCONTRADO',
    ]);
    expect(error(await pedir('GET', `/torneos/${crypto.randomUUID()}/parejas`, ana.token))).toEqual(
      [404, 'NO_ENCONTRADO'],
    );
  });
});

describe('PUT /parejas/{id}/confirmacion', () => {
  // Se repite para que los dos pedidos se crucen dentro de la transacción al menos una vez.
  it('ADR-11: con un solo lugar libre y dos confirmaciones a la vez, entra una', async () => {
    for (let vuelta = 0; vuelta < 10; vuelta++) {
      const t = await torneoAbierto();
      await pareja(t.id, 1, 'CONFIRMADA');
      await pareja(t.id, 2, 'CONFIRMADA');
      const a = await pareja(t.id, 3);
      const b = await pareja(t.id, 4);
      const respuestas = await Promise.all([confirmar(a, true), confirmar(b, true)]);
      expect(respuestas.map((r) => r.status).sort()).toEqual([200, 409]);
      const rechazada = respuestas.find((r) => r.status === 409);
      expect(rechazada && error(rechazada)).toEqual([409, 'CUPO_COMPLETO']);
      expect(await prisma.pareja.count({ where: { torneoId: t.id, estado: 'CONFIRMADA' } })).toBe(
        3,
      );
    }
  });

  it('CU-07: una pareja desmarcada vuelve a su lugar en la lista', async () => {
    const t = await torneoAbierto();
    const ids = [await pareja(t.id, 1), await pareja(t.id, 2), await pareja(t.id, 3)];
    const r = await confirmar(ids[2], true);
    expect(r.status).toBe(200);
    expect(parejaSchema.parse(r.cuerpo).estado).toBe('CONFIRMADA');
    expect((await listar(t.id)).map((p) => p.id)).toEqual(ids);

    const desmarcada = await confirmar(ids[2], false);
    expect(parejaSchema.parse(desmarcada.cuerpo).estado).toBe('ANOTADA');
    const lista = await listar(t.id);
    expect(lista.map((p) => [p.id, p.estado])).toEqual(ids.map((id) => [id, 'ANOTADA']));
  });

  it('CU-08: con el cupo completo no confirma; al desmarcar a otra se libera el lugar', async () => {
    const t = await torneoAbierto();
    const confirmadas = [
      await pareja(t.id, 1, 'CONFIRMADA'),
      await pareja(t.id, 2, 'CONFIRMADA'),
      await pareja(t.id, 3, 'CONFIRMADA'),
    ];
    const espera = await pareja(t.id, 4);
    expect(error(await confirmar(espera, true))).toEqual([409, 'CUPO_COMPLETO']);
    // Repetir una confirmación ya hecha no choca con el cupo (EC-28).
    expect((await confirmar(confirmadas[0], true)).status).toBe(200);
    expect((await confirmar(confirmadas[1], false)).status).toBe(200);
    expect((await confirmar(espera, true)).status).toBe(200);
  });

  it('EC-25 y validación: pareja de otro dueño, inexistente o pedido sin confirmada', async () => {
    const t = await torneoAbierto();
    const p = await pareja(t.id, 1);
    expect(error(await confirmar(p, true, beto.token))).toEqual([404, 'NO_ENCONTRADO']);
    expect(error(await confirmar(crypto.randomUUID(), true))).toEqual([404, 'NO_ENCONTRADO']);
    expect(error(await pedir('PUT', `/parejas/${p}/confirmacion`, ana.token, {}))).toEqual([
      400,
      'VALIDACION',
    ]);
    expect((await prisma.pareja.findUniqueOrThrow({ where: { id: p } })).estado).toBe('ANOTADA');
  });

  it('RF-16: con el torneo empezado o cancelado responde ESTADO_INVALIDO', async () => {
    for (const estado of ['EN_JUEGO', 'CANCELADO'] as const) {
      const t = await torneoAbierto();
      const p = await pareja(t.id, 1);
      await forzar(t.id, { estado });
      expect(error(await confirmar(p, true))).toEqual([409, 'ESTADO_INVALIDO']);
    }
  });
});

describe('POST /torneos/{id}/cerrar-inscripcion', () => {
  it('CU-11: cierra sin tocar las parejas, que se siguen confirmando', async () => {
    const t = await torneoAbierto();
    const p = await pareja(t.id, 1);
    const r = await pedir('POST', `/torneos/${t.id}/cerrar-inscripcion`, ana.token);
    expect(r.status).toBe(200);
    expect(torneoSchema.parse(r.cuerpo).estado).toBe('INSCRIPCION_CERRADA');
    expect((await listar(t.id)).map((x) => [x.id, x.estado])).toEqual([[p, 'ANOTADA']]);
    expect((await confirmar(p, true)).status).toBe(200);

    expect(error(await pedir('POST', `/torneos/${t.id}/cerrar-inscripcion`, ana.token))).toEqual([
      409,
      'ESTADO_INVALIDO',
    ]);
    const link = await pedir('POST', `/publico/torneos/${t.codigo}/parejas`, undefined, {
      jugadores: [nuevo('30111222'), nuevo('30111333')],
    });
    expect(error(link)).toEqual([409, 'INSCRIPCION_CERRADA']);
  });

  it('EC-25: el torneo de otro dueño responde NO_ENCONTRADO', async () => {
    const t = await torneoAbierto();
    expect(error(await pedir('POST', `/torneos/${t.id}/cerrar-inscripcion`, beto.token))).toEqual([
      404,
      'NO_ENCONTRADO',
    ]);
  });
});

function nuevo(dni: string): object {
  return {
    tipo: 'SOY_NUEVO',
    nombre: 'Pedro',
    apellido: 'Inventado',
    dni,
    sexo: 'MASCULINO',
    categoria: 7,
    telefono: '11 5555-0001',
  };
}

describe('ADR-06: pasada la fecha de cierre', () => {
  it('el link no acepta inscripciones, y las parejas se siguen confirmando', async () => {
    const t = await torneoAbierto();
    const p = await pareja(t.id, 1);
    await forzar(t.id, { inscripcionCierraEn: new Date(Date.now() - 60_000) });
    const link = await pedir('POST', `/publico/torneos/${t.codigo}/parejas`, undefined, {
      jugadores: [nuevo('30111444'), nuevo('30111555')],
    });
    expect(error(link)).toEqual([409, 'INSCRIPCION_CERRADA']);
    expect(
      torneoSchema.parse((await pedir('GET', `/torneos/${t.id}`, ana.token)).cuerpo).estado,
    ).toBe('INSCRIPCION_CERRADA');
    expect((await confirmar(p, true)).status).toBe(200);
  });
});

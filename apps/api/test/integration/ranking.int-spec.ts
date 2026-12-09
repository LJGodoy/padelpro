import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  aIsoArgentina,
  circuitoSchema,
  rankingSchema,
  respuestaErrorSchema,
  sesionSchema,
  torneosDelJugadorSchema,
} from '@padelpro/shared';
import { PrismaClient } from '@prisma/client';
import { AppModule } from '../../src/app.module';
import { configurarApp } from '../../src/common/configurar-app';

// Ranking del dueño por circuito (RN-07) contra padelpro_test. Datos inventados.
process.env.JWT_ACCESS_SECRET = 'secreto-de-prueba';

const prisma = new PrismaClient();
let app: INestApplication;
let base: string;

interface Resultado {
  status: number;
  cuerpo: unknown;
}

async function pedir(ruta: string, credencial?: string): Promise<Resultado> {
  const headers: Record<string, string> = {};
  if (credencial) headers.authorization = `Bearer ${credencial}`;
  const r = await fetch(`${base}${ruta}`, { headers });
  const texto = await r.text();
  return { status: r.status, cuerpo: texto ? JSON.parse(texto) : undefined };
}

const error = (r: Resultado): [number, string] => [
  r.status,
  respuestaErrorSchema.parse(r.cuerpo).error.code,
];

const anioActual = Number(aIsoArgentina(new Date()).slice(0, 4));
const fecha = (iso: string): Date => new Date(`${iso}T21:00:00Z`);

let ana: { token: string; id: string };
let beto: { token: string; id: string };
let circuitoId: string;
let otroCircuitoId: string;
let complejoId: string;

async function dueno(email: string): Promise<{ token: string; id: string }> {
  const r = await fetch(`${base}/auth/registro`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      nombre: 'Ana',
      apellido: 'Inventada',
      email,
      password: 'clave-segura-1',
    }),
  });
  const s = sesionSchema.parse(await r.json());
  return { token: s.accessToken, id: s.usuario.id };
}

async function circuito(token: string, nombre: string): Promise<string> {
  const r = await fetch(`${base}/circuitos`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    body: JSON.stringify({ nombre, tipo: 'MASCULINO', tipoCategoria: 'PURA', valorCategoria: 7 }),
  });
  return circuitoSchema.parse(await r.json()).id;
}

let n = 0;
// Finalizado directo en la base: acá importa el ranking, no el recorrido del torneo.
async function torneo(finalizadoEn: Date, circuito = circuitoId): Promise<string> {
  n += 1;
  const t = await prisma.torneo.create({
    data: {
      circuitoId: circuito,
      complejoId,
      nombre: `Torneo ${n}`,
      tipo: 'MASCULINO',
      estado: 'FINALIZADO',
      cupoParejas: 8,
      inscripcionCierraEn: finalizadoEn,
      codigoPublico: `codigo-de-prueba-${String(n).padStart(3, '0')}`,
      finalizadoEn,
    },
  });
  return t.id;
}

let dni = 44_000_000;
async function jugador(apellido: string, categoria: number): Promise<string> {
  dni += 1;
  const j = await prisma.jugador.create({
    data: {
      duenoId: ana.id,
      dni: String(dni),
      nombre: 'Juan',
      apellido,
      sexo: 'MASCULINO',
      categoria,
      telefono: `11 5555-${dni % 10000}`,
    },
  });
  return j.id;
}

// Como lo hace PATCH /jugadores/{id}: el historial guarda la anterior y la nueva.
async function cambiar(jugadorId: string, de: number, a: number, cambiadaEn: Date) {
  await prisma.cambioCategoria.create({
    data: { jugadorId, categoriaAnterior: de, categoriaNueva: a, cambiadaPor: ana.id, cambiadaEn },
  });
  await prisma.jugador.update({ where: { id: jugadorId }, data: { categoria: a } });
}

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
  circuitoId = await circuito(ana.token, 'Liga');
  otroCircuitoId = await circuito(ana.token, 'Otra liga');
  complejoId = (
    await prisma.complejo.create({
      data: { duenoId: ana.id, nombre: 'Club', direccion: 'Calle 123' },
    })
  ).id;
});

afterAll(async () => {
  await prisma.$executeRawUnsafe('TRUNCATE usuarios CASCADE');
  await prisma.$executeRawUnsafe('TRUNCATE intentos');
  await prisma.$disconnect();
  await app.close();
});

describe('GET /circuitos/{id}/ranking', () => {
  let campeon: string;
  let t1: string;
  let t2: string;

  beforeAll(async () => {
    t1 = await torneo(fecha('2026-03-01'));
    t2 = await torneo(fecha('2026-05-01'));
    const t2027 = await torneo(fecha('2027-03-01'));
    const ajeno = await torneo(fecha('2026-03-01'), otroCircuitoId);
    campeon = await jugador('Campeón', 7);
    const finalista = await jugador('Finalista', 7);
    const futuro = await jugador('Futuro', 7);
    await prisma.puntaje.createMany({
      data: [
        { torneoId: t1, jugadorId: campeon, anio: 2026, instancia: 'CAMPEON', puntos: 1000 },
        { torneoId: t2, jugadorId: campeon, anio: 2026, instancia: 'SEMIFINAL', puntos: 600 },
        { torneoId: t1, jugadorId: finalista, anio: 2026, instancia: 'FINALISTA', puntos: 800 },
        { torneoId: ajeno, jugadorId: finalista, anio: 2026, instancia: 'CAMPEON', puntos: 1000 },
        { torneoId: t2027, jugadorId: futuro, anio: 2027, instancia: 'ZONA', puntos: 100 },
      ],
    });
  });

  it('el ranking del año pedido en ese circuito, con los años que tienen puntos', async () => {
    const r = await pedir(`/circuitos/${circuitoId}/ranking?anio=2026`, ana.token);
    expect(r.status).toBe(200);
    const ranking = rankingSchema.parse(r.cuerpo);
    expect(ranking.anio).toBe(2026);
    expect(ranking.anios).toEqual([2027, 2026]);
    // Los puntos del otro circuito no suman acá.
    expect(
      ranking.filas.map((f) => [f.puesto, f.apellido, f.puntos, f.titulos, f.finales]),
    ).toEqual([
      [1, 'Campeón', 1600, 1, 1],
      [2, 'Finalista', 800, 0, 1],
    ]);
    expect(ranking.filas[0]).toMatchObject({ jugadorId: campeon, cambio: null });

    const r2027 = rankingSchema.parse(
      (await pedir(`/circuitos/${circuitoId}/ranking?anio=2027`, ana.token)).cuerpo,
    );
    expect(r2027.filas.map((f) => f.apellido)).toEqual(['Futuro']);

    // Sin anio, el año en curso.
    const actual = rankingSchema.parse(
      (await pedir(`/circuitos/${circuitoId}/ranking`, ana.token)).cuerpo,
    );
    expect(actual.anio).toBe(anioActual);
    expect(error(await pedir(`/circuitos/${circuitoId}/ranking?anio=1999`, ana.token))).toEqual([
      400,
      'VALIDACION',
    ]);
  });

  it('los torneos del jugador en el año, por fecha de finalización', async () => {
    const r = await pedir(`/circuitos/${circuitoId}/ranking/${campeon}?anio=2026`, ana.token);
    expect(r.status).toBe(200);
    const nombres = await prisma.torneo.findMany({ where: { id: { in: [t1, t2] } } });
    const de = (id: string) => nombres.find((t) => t.id === id)!;
    expect(torneosDelJugadorSchema.parse(r.cuerpo)).toEqual({
      anio: 2026,
      nombre: 'Juan',
      apellido: 'Campeón',
      puntos: 1600,
      torneos: [
        {
          nombre: de(t1).nombre,
          codigo: de(t1).codigoPublico,
          finalizadoEn: '2026-03-01T18:00:00-03:00',
          instancia: 'CAMPEON',
          puntos: 1000,
        },
        {
          nombre: de(t2).nombre,
          codigo: de(t2).codigoPublico,
          finalizadoEn: '2026-05-01T18:00:00-03:00',
          instancia: 'SEMIFINAL',
          puntos: 600,
        },
      ],
    });
    // Sin puntos en ese año o en ese circuito: 404.
    expect(
      error(await pedir(`/circuitos/${circuitoId}/ranking/${campeon}?anio=2027`, ana.token)),
    ).toEqual([404, 'NO_ENCONTRADO']);
    expect(
      error(await pedir(`/circuitos/${otroCircuitoId}/ranking/${campeon}?anio=2026`, ana.token)),
    ).toEqual([404, 'NO_ENCONTRADO']);
  });

  it('otro dueño, un circuito inexistente o sin sesión no lo ven', async () => {
    const inexistente = '00000000-0000-4000-8000-000000000000';
    for (const ruta of [
      `/circuitos/${circuitoId}/ranking`,
      `/circuitos/${circuitoId}/ranking/${campeon}?anio=2026`,
    ]) {
      expect(error(await pedir(ruta, beto.token))).toEqual([404, 'NO_ENCONTRADO']);
      expect(error(await pedir(ruta))).toEqual([401, 'NO_AUTENTICADO']);
    }
    expect(error(await pedir(`/circuitos/${inexistente}/ranking`, ana.token))).toEqual([
      404,
      'NO_ENCONTRADO',
    ]);
    // El circuito de Beto existe pero tampoco muestra el de Ana.
    const deBeto = await circuito(beto.token, 'Liga de Beto');
    const vacio = rankingSchema.parse(
      (await pedir(`/circuitos/${deBeto}/ranking?anio=2026`, beto.token)).cuerpo,
    );
    expect(vacio).toEqual({ anio: 2026, anios: [], filas: [] });
  });
});

describe('marca de ascenso y descenso', () => {
  it('compara la categoría al terminar su primer torneo del año con la de hoy', async () => {
    const circuitoCambios = await circuito(ana.token, 'Liga de cambios');
    const marzo = await torneo(fecha('2026-03-01'), circuitoCambios);
    const mayo = await torneo(fecha('2026-05-01'), circuitoCambios);
    const sube = await jugador('Sube', 7);
    const baja = await jugador('Baja', 5);
    const antes = await jugador('Antes', 8);
    const entreTorneos = await jugador('Entre', 7);
    const vuelve = await jugador('Vuelve', 7);
    await prisma.puntaje.createMany({
      data: [sube, baja, antes, entreTorneos, vuelve].flatMap((jugadorId, i) => [
        { torneoId: mayo, jugadorId, anio: 2026, instancia: 'ZONA' as const, puntos: 100 + i },
        ...(jugadorId === entreTorneos
          ? [{ torneoId: marzo, jugadorId, anio: 2026, instancia: 'ZONA' as const, puntos: 100 }]
          : []),
      ]),
    });
    await cambiar(sube, 7, 6, fecha('2026-06-01'));
    await cambiar(baja, 5, 6, fecha('2026-06-01'));
    await cambiar(antes, 8, 7, fecha('2026-02-01')); // antes de su primer torneo: no cuenta
    await cambiar(entreTorneos, 7, 6, fecha('2026-04-01')); // después del primero (marzo)
    await cambiar(vuelve, 7, 6, fecha('2026-06-01'));
    await cambiar(vuelve, 6, 7, fecha('2026-07-01'));

    const { filas } = rankingSchema.parse(
      (await pedir(`/circuitos/${circuitoCambios}/ranking?anio=2026`, ana.token)).cuerpo,
    );
    const cambio = Object.fromEntries(filas.map((f) => [f.apellido, f.cambio]));
    expect(cambio).toEqual({
      Sube: { sentido: 'ASCENDIDO', categoria: 6 },
      Baja: { sentido: 'DESCENDIDO', categoria: 6 },
      Antes: null,
      Entre: { sentido: 'ASCENDIDO', categoria: 6 },
      Vuelve: null,
    });
  });
});

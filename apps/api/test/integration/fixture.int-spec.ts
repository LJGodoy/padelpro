import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  aIsoArgentina,
  circuitoSchema,
  complejoSchema,
  fixtureSchema,
  partidoMovidoSchema,
  respuestaErrorSchema,
  sesionSchema,
  torneoSchema,
  type Fixture,
} from '@padelpro/shared';
import { PrismaClient } from '@prisma/client';
import { AppModule } from '../../src/app.module';
import { configurarApp } from '../../src/common/configurar-app';

// P-10 contra padelpro_test. Datos inventados.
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
const canchaIds: string[] = [];

let dni = 41_000_000;
async function pareja(torneoId: string, estado: 'ANOTADA' | 'CONFIRMADA'): Promise<string> {
  const jugadores = [];
  for (const posicion of [1, 2]) {
    dni += 1;
    const j = await prisma.jugador.create({
      data: {
        duenoId: ana.id,
        dni: String(dni),
        nombre: `Juan${dni % 1000}`,
        apellido: 'Inventado',
        sexo: 'MASCULINO',
        categoria: 7,
        telefono: '11 5555-0000',
      },
    });
    jugadores.push({ jugadorId: j.id, posicion });
  }
  const p = await prisma.pareja.create({
    data: { torneoId, origen: 'LINK', estado, jugadores: { create: jugadores } },
  });
  return p.id;
}

// Cada prueba juega en su propio día, de 9 a 18, en las dos canchas: así no se mezclan los grupos.
let dia = 20;
async function torneo(
  parejas: number,
  { cerrar = true, enDia = dia++ }: { cerrar?: boolean; enDia?: number } = {},
): Promise<{ id: string; parejas: string[]; dia: number }> {
  const creado = await pedir('POST', '/torneos', ana.token, {
    circuitoId,
    complejoId,
    nombre: `Torneo del día ${enDia}`,
    cupoParejas: 16,
    inscripcionCierraEn: enDias(10),
    jornadas: [{ inicio: enDias(enDia, 12), fin: enDias(enDia, 21) }],
    canchaIds,
  });
  const { id } = torneoSchema.parse(creado.cuerpo);
  await pedir('POST', `/torneos/${id}/abrir-inscripcion`, ana.token, {});
  const ids: string[] = [];
  for (let i = 0; i < parejas; i++) ids.push(await pareja(id, 'CONFIRMADA'));
  if (cerrar)
    expect((await pedir('POST', `/torneos/${id}/cerrar-inscripcion`, ana.token)).status).toBe(200);
  return { id, parejas: ids, dia: enDia };
}

const armar = async (id: string): Promise<Fixture> => {
  const r = await pedir('POST', `/torneos/${id}/fixture`, ana.token);
  expect(r.status).toBe(201);
  return fixtureSchema.parse(r.cuerpo);
};
const ver = async (id: string): Promise<Fixture> => {
  const r = await pedir('GET', `/torneos/${id}/fixture`, ana.token);
  expect(r.status).toBe(200);
  return fixtureSchema.parse(r.cuerpo);
};
const hora = (inicio: string | null): string | null => inicio && inicio.slice(11, 16);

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
        tipo: 'MASCULINO',
        tipoCategoria: 'PURA',
        valorCategoria: 7,
      })
    ).cuerpo,
  ).id;
  const complejo = await pedir('POST', '/complejos', ana.token, {
    nombre: 'Club',
    direccion: 'Calle 123',
  });
  complejoId = complejoSchema.parse(complejo.cuerpo).id;
  for (const nombre of ['Cancha 1', 'Cancha 2']) {
    const r = await pedir('POST', `/complejos/${complejoId}/canchas`, ana.token, { nombre });
    canchaIds.push((r.cuerpo as { id: string }).id);
  }
});

afterAll(async () => {
  await prisma.$executeRawUnsafe('TRUNCATE usuarios CASCADE');
  await prisma.$executeRawUnsafe('TRUNCATE intentos');
  await prisma.$disconnect();
  await app.close();
});

describe('POST y GET /torneos/{id}/fixture', () => {
  it('8 parejas: 2 zonas, semifinales y final, con horarios y a qué partido pasa el ganador', async () => {
    const t = await torneo(8);
    const vacio = await ver(t.id);
    expect(vacio).toMatchObject({ zonas: [], partidos: [], desactualizado: false });
    expect(vacio.canchas.map((c) => c.nombre)).toEqual(['Cancha 1', 'Cancha 2']);

    const f = await armar(t.id);
    expect(f.zonas.map((z) => [z.letra, z.posiciones.length])).toEqual([
      ['A', 4],
      ['B', 4],
    ]);
    expect(f.partidos).toHaveLength(11);
    expect(f.partidos.every((p) => p.inicio && p.canchaId && p.complejo === 'Club')).toBe(true);
    const llave = f.partidos.filter((p) => p.ronda);
    expect(llave.map((p) => [p.ronda, hora(p.inicio)])).toEqual([
      ['SEMIFINAL', '15:00'],
      ['SEMIFINAL', '15:00'],
      ['FINAL', '16:30'],
    ]);
    expect(llave[0]).toMatchObject({
      pareja1: null,
      origen1: '1ro de zona A',
      origen2: '2do de zona B',
    });
    expect(llave[2]).toMatchObject({
      origen1: 'Ganador del partido 9',
      origen2: 'Ganador del partido 10',
    });
    expect(f.torneosAfectados).toEqual([]);
    expect(f.desactualizado).toBe(false);

    // Guardado: el ganador de cada semifinal pasa a la final.
    const final = await prisma.partido.findFirstOrThrow({
      where: { torneoId: t.id, ronda: 'FINAL' },
    });
    expect(
      await prisma.partido.count({ where: { torneoId: t.id, ganadorPasaAId: final.id } }),
    ).toBe(2);
    const sorteos = await prisma.pareja.findMany({
      where: { torneoId: t.id },
      select: { sorteo: true },
    });
    expect(sorteos.map((s) => s.sorteo).sort((a, b) => (a ?? 0) - (b ?? 0))).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8,
    ]);

    const leido = await ver(t.id);
    expect(leido.partidos).toEqual(f.partidos);
    expect(leido.zonas).toEqual(f.zonas);

    // Volver a armar reemplaza el anterior.
    await armar(t.id);
    expect(await prisma.partido.count({ where: { torneoId: t.id } })).toBe(11);
    expect(await prisma.zona.count({ where: { torneoId: t.id } })).toBe(2);
  });

  it('si no entran todos los partidos, guarda los demás y avisa TURNOS_INSUFICIENTES', async () => {
    // 16 parejas: 23 partidos para 12 turnos (6 por cancha) en el día.
    const t = await torneo(16);
    const f = await armar(t.id);
    const sinHorario = f.partidos.filter((p) => !p.inicio);
    expect(sinHorario.length).toBeGreaterThan(0);
    expect(sinHorario.every((p) => p.canchaId === null)).toBe(true);
    expect(f.partidos.some((p) => p.inicio)).toBe(true);
    expect(f.avisos.map((a) => a.codigo)).toContain('TURNOS_INSUFICIENTES');
    expect((await ver(t.id)).partidos).toEqual(f.partidos);
  });

  it('con 2 parejas confirmadas responde FALTAN_PAREJAS', async () => {
    const t = await torneo(2);
    const r = await pedir('POST', `/torneos/${t.id}/fixture`, ana.token);
    expect(error(r)).toEqual([409, 'FALTAN_PAREJAS']);
    expect(respuestaErrorSchema.parse(r.cuerpo).error.details[0].field).toBe(t.id);
  });

  it('con otro torneo en las mismas canchas y la inscripción abierta, responde INSCRIPCIONES_ABIERTAS', async () => {
    const t = await torneo(4);
    const otro = await torneo(3, { cerrar: false, enDia: t.dia });
    const r = await pedir('POST', `/torneos/${t.id}/fixture`, ana.token);
    expect(error(r)).toEqual([409, 'INSCRIPCIONES_ABIERTAS']);
    expect(respuestaErrorSchema.parse(r.cuerpo).error.details.map((d) => d.field)).toEqual([
      otro.id,
    ]);
  });

  it('se programan juntos: indica a qué otros torneos les cambian los horarios', async () => {
    const t = await torneo(4);
    const otro = await torneo(3, { enDia: t.dia });
    expect((await ver(t.id)).torneosAfectados).toEqual([
      { id: otro.id, nombre: `Torneo del día ${t.dia}` },
    ]);
    const f = await armar(t.id);
    expect(f.torneosAfectados.map((x) => x.id)).toEqual([otro.id]);
    // El otro, que no tenía fixture, queda armado; ninguna cancha tiene dos partidos a la vez.
    const delOtro = await ver(otro.id);
    expect(delOtro.zonas).toHaveLength(1);
    const ocupados = [...f.partidos, ...delOtro.partidos].map((p) => `${p.canchaId}${p.inicio}`);
    expect(new Set(ocupados).size).toBe(ocupados.length);

    // Volver a armar el otro conserva las zonas del primero.
    const zonas = await prisma.pareja.findMany({
      where: { torneoId: t.id },
      select: { zonaId: true },
    });
    await armar(otro.id);
    expect(
      await prisma.pareja.findMany({ where: { torneoId: t.id }, select: { zonaId: true } }),
    ).toEqual(zonas);
  });

  it('EC-25: el fixture de otro dueño responde NO_ENCONTRADO', async () => {
    const t = await torneo(3);
    await armar(t.id);
    const [partido] = (await ver(t.id)).partidos;
    expect(error(await pedir('GET', `/torneos/${t.id}/fixture`, beto.token))).toEqual([
      404,
      'NO_ENCONTRADO',
    ]);
    expect(error(await pedir('POST', `/torneos/${t.id}/fixture`, beto.token))).toEqual([
      404,
      'NO_ENCONTRADO',
    ]);
    expect(
      error(
        await pedir('PATCH', `/partidos/${partido.id}`, beto.token, { canchaId: canchaIds[0] }),
      ),
    ).toEqual([404, 'NO_ENCONTRADO']);
    expect(error(await pedir('POST', `/torneos/${t.id}/iniciar`, beto.token))).toEqual([
      404,
      'NO_ENCONTRADO',
    ]);
  });
});

describe('POST /torneos/{id}/iniciar', () => {
  it('si cambian las parejas confirmadas después de armar el fixture, no se inicia hasta volver a armarlo', async () => {
    const t = await torneo(4);
    expect(error(await pedir('POST', `/torneos/${t.id}/iniciar`, ana.token))).toEqual([
      409,
      'ESTADO_INVALIDO',
    ]);
    await armar(t.id);
    const nueva = await pareja(t.id, 'ANOTADA');
    expect(
      (await pedir('PUT', `/parejas/${nueva}/confirmacion`, ana.token, { confirmada: true }))
        .status,
    ).toBe(200);
    expect((await ver(t.id)).desactualizado).toBe(true);
    expect(error(await pedir('POST', `/torneos/${t.id}/iniciar`, ana.token))).toEqual([
      409,
      'ESTADO_INVALIDO',
    ]);

    // Desconfirmar una que estaba en el fixture también lo deja desactualizado.
    await armar(t.id);
    await pedir('PUT', `/parejas/${t.parejas[0]}/confirmacion`, ana.token, { confirmada: false });
    expect(error(await pedir('POST', `/torneos/${t.id}/iniciar`, ana.token))).toEqual([
      409,
      'ESTADO_INVALIDO',
    ]);

    await armar(t.id);
    const r = await pedir('POST', `/torneos/${t.id}/iniciar`, ana.token);
    expect(r.status).toBe(200);
    expect(torneoSchema.parse(r.cuerpo).estado).toBe('EN_JUEGO');
    expect(error(await pedir('POST', `/torneos/${t.id}/fixture`, ana.token))).toEqual([
      409,
      'ESTADO_INVALIDO',
    ]);
  });
});

describe('Ajustes: PATCH /partidos/{id} y POST /torneos/{id}/fixture/intercambio', () => {
  it('mover un partido sobre otro se permite y avisa', async () => {
    const t = await torneo(4);
    const f = await armar(t.id);
    const [a, b] = f.partidos.filter((p) => p.canchaId === canchaIds[0]);
    const r = await pedir('PATCH', `/partidos/${b.id}`, ana.token, { inicio: a.inicio });
    expect(r.status).toBe(200);
    const movido = partidoMovidoSchema.parse(r.cuerpo);
    expect(movido.partido).toMatchObject({ id: b.id, inicio: a.inicio, canchaId: canchaIds[0] });
    expect(movido.avisos.map((x) => x.codigo)).toEqual(['PARTIDOS_SUPERPUESTOS']);
    expect((await ver(t.id)).avisos.map((x) => x.codigo)).toContain('PARTIDOS_SUPERPUESTOS');

    // Sin superposición, sin aviso; una cancha que no es del torneo no se acepta.
    const libre = enDias(t.dia, 25);
    const sinAviso = partidoMovidoSchema.parse(
      (await pedir('PATCH', `/partidos/${b.id}`, ana.token, { inicio: libre })).cuerpo,
    );
    expect(sinAviso.avisos).toEqual([]);
    expect(
      error(
        await pedir('PATCH', `/partidos/${b.id}`, ana.token, { canchaId: crypto.randomUUID() }),
      ),
    ).toEqual([400, 'VALIDACION']);
    expect(error(await pedir('PATCH', `/partidos/${b.id}`, ana.token, {}))).toEqual([
      400,
      'VALIDACION',
    ]);
  });

  it('antes de empezar, cada pareja toma la zona, el orden y los partidos de la otra', async () => {
    const t = await torneo(6);
    await armar(t.id);
    const antes = await prisma.pareja.findMany({
      where: { torneoId: t.id },
      select: { id: true, zonaId: true, ordenEnZona: true },
    });
    const zonaA = antes.find((p) => p.zonaId === antes[0].zonaId)!;
    const zonaB = antes.find((p) => p.zonaId !== antes[0].zonaId)!;
    const partidosDe = (id: string) =>
      prisma.partido.findMany({
        where: { OR: [{ pareja1Id: id }, { pareja2Id: id }] },
        select: { id: true },
        orderBy: { numero: 'asc' },
      });
    const deA = await partidosDe(zonaA.id);
    const r = await pedir('POST', `/torneos/${t.id}/fixture/intercambio`, ana.token, {
      pareja1Id: zonaA.id,
      pareja2Id: zonaB.id,
    });
    expect(r.status).toBe(200);
    fixtureSchema.parse(r.cuerpo);
    expect(
      await prisma.pareja.findUniqueOrThrow({
        where: { id: zonaB.id },
        select: { zonaId: true, ordenEnZona: true },
      }),
    ).toEqual({
      zonaId: zonaA.zonaId,
      ordenEnZona: zonaA.ordenEnZona,
    });
    expect(await partidosDe(zonaB.id)).toEqual(deA);
    expect(
      error(
        await pedir('POST', `/torneos/${t.id}/fixture/intercambio`, ana.token, {
          pareja1Id: zonaA.id,
          pareja2Id: crypto.randomUUID(),
        }),
      ),
    ).toEqual([404, 'NO_ENCONTRADO']);
  });

  it('con el torneo en juego se puede mover un partido, pero no cambiar parejas de zona', async () => {
    const t = await torneo(3);
    const f = await armar(t.id);
    expect((await pedir('POST', `/torneos/${t.id}/iniciar`, ana.token)).status).toBe(200);
    const r = await pedir('PATCH', `/partidos/${f.partidos[0].id}`, ana.token, {
      canchaId: canchaIds[1],
      inicio: enDias(t.dia, 20),
    });
    expect(r.status).toBe(200);
    expect(partidoMovidoSchema.parse(r.cuerpo).partido.canchaId).toBe(canchaIds[1]);
    expect(
      error(
        await pedir('POST', `/torneos/${t.id}/fixture/intercambio`, ana.token, {
          pareja1Id: t.parejas[0],
          pareja2Id: t.parejas[1],
        }),
      ),
    ).toEqual([409, 'ESTADO_INVALIDO']);
  });
});

describe('POST /torneos/{id}/abrir-inscripcion', () => {
  it('reabrir la inscripción borra el fixture', async () => {
    const t = await torneo(3);
    await armar(t.id);
    expect(
      (
        await pedir('POST', `/torneos/${t.id}/abrir-inscripcion`, ana.token, {
          inscripcionCierraEn: enDias(5),
        })
      ).status,
    ).toBe(200);
    expect((await ver(t.id)).partidos).toEqual([]);
  });
});

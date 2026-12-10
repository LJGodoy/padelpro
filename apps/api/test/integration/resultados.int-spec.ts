import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  aIsoArgentina,
  circuitoSchema,
  complejoSchema,
  fixtureSchema,
  parejaSchema,
  partidoAgendaSchema,
  respuestaErrorSchema,
  sesionSchema,
  torneoSchema,
  z,
  type Fixture,
  type Partido,
} from '@padelpro/shared';
import { PrismaClient } from '@prisma/client';
import { AppModule } from '../../src/app.module';
import { configurarApp } from '../../src/common/configurar-app';

// P-11 contra padelpro_test. Datos inventados.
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
const detalles = (r: Resultado) => respuestaErrorSchema.parse(r.cuerpo).error.details;

const DIA = 86_400_000;
// Hora argentina h (puede pasar de 24) del día d contado desde hoy.
const aLas = (d: number, h: number, m = 0): string =>
  aIsoArgentina(
    new Date(Math.floor(Date.now() / DIA) * DIA + d * DIA + ((h + 3) * 60 + m) * 60_000),
  );
const fechaDe = (d: number): string => aLas(d, 12).slice(0, 10);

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
let otroComplejo: { id: string; canchaId: string };

let dni = 42_000_000;
async function jugador(categoria = 7): Promise<string> {
  dni += 1;
  const j = await prisma.jugador.create({
    data: {
      duenoId: ana.id,
      dni: String(dni),
      nombre: `Juan${dni % 1000}`,
      apellido: 'Inventado',
      sexo: 'MASCULINO',
      categoria,
      telefono: '11 5555-0000',
    },
  });
  return j.id;
}
async function pareja(torneoId: string, jugadorIds?: string[]): Promise<string> {
  const ids = jugadorIds ?? [await jugador(), await jugador()];
  const p = await prisma.pareja.create({
    data: {
      torneoId,
      origen: 'LINK',
      estado: 'CONFIRMADA',
      jugadores: { create: ids.map((jugadorId, i) => ({ jugadorId, posicion: i + 1 })) },
    },
  });
  return p.id;
}

// Cada prueba juega en su propio día, de 9 a 18: así no se mezclan los grupos.
let dia = 30;
async function torneo(
  parejas: number,
  {
    enDia = dia++,
    complejo = complejoId,
    canchas = canchaIds,
    iniciar = true,
    primera,
  }: {
    enDia?: number;
    complejo?: string;
    canchas?: string[];
    iniciar?: boolean;
    primera?: string[];
  } = {},
): Promise<{ id: string; dia: number }> {
  const creado = await pedir('POST', '/torneos', ana.token, {
    circuitoId,
    complejoId: complejo,
    nombre: `Torneo del día ${enDia}`,
    cupoParejas: 16,
    inscripcionCierraEn: aLas(5, 12),
    jornadas: [{ inicio: aLas(enDia, 9), fin: aLas(enDia, 18) }],
    canchaIds: canchas,
  });
  const { id } = torneoSchema.parse(creado.cuerpo);
  await pedir('POST', `/torneos/${id}/abrir-inscripcion`, ana.token, {});
  for (let i = 0; i < parejas; i++) await pareja(id, i === 0 ? primera : undefined);
  await pedir('POST', `/torneos/${id}/cerrar-inscripcion`, ana.token);
  expect((await pedir('POST', `/torneos/${id}/fixture`, ana.token)).status).toBe(201);
  if (iniciar) expect((await pedir('POST', `/torneos/${id}/iniciar`, ana.token)).status).toBe(200);
  return { id, dia: enDia };
}

const ver = async (id: string): Promise<Fixture> =>
  fixtureSchema.parse((await pedir('GET', `/torneos/${id}/fixture`, ana.token)).cuerpo);

const sets = (...s: [number, number][]) => s.map(([games1, games2]) => ({ games1, games2 }));
const GANA1 = { tipo: 'NORMAL', sets: sets([6, 3], [6, 4]) };
const GANA2 = { tipo: 'NORMAL', sets: sets([3, 6], [4, 6]) };
const cargar = (partidoId: string, cuerpo: unknown, token = ana.token) =>
  pedir('PUT', `/partidos/${partidoId}/resultado`, token, cuerpo);
const cargarBien = async (partidoId: string, cuerpo: unknown): Promise<Fixture> => {
  const r = await cargar(partidoId, cuerpo);
  expect(r.status).toBe(200);
  return fixtureSchema.parse(r.cuerpo);
};

const pendiente = (f: Fixture, filtro: (p: Partido) => boolean = () => true) =>
  f.partidos.find((p) => !p.resultado && p.pareja1 && p.pareja2 && filtro(p));

// Carga el próximo partido definido hasta terminar (o hasta que el filtro no encuentre más).
async function jugar(
  id: string,
  cuerpo: (p: Partido) => unknown = () => GANA1,
  filtro?: (p: Partido) => boolean,
): Promise<Fixture> {
  let f = await ver(id);
  for (let p = pendiente(f, filtro); p; p = pendiente(f, filtro))
    f = await cargarBien(p.id, cuerpo(p));
  return f;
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
  const crearComplejo = async (nombre: string, canchas: string[]) => {
    const c = complejoSchema.parse(
      (await pedir('POST', '/complejos', ana.token, { nombre, direccion: 'Calle 123' })).cuerpo,
    );
    const ids: string[] = [];
    for (const n of canchas) {
      const r = await pedir('POST', `/complejos/${c.id}/canchas`, ana.token, { nombre: n });
      ids.push((r.cuerpo as { id: string }).id);
    }
    return { id: c.id, ids };
  };
  const club = await crearComplejo('Club', ['Cancha 1', 'Cancha 2']);
  complejoId = club.id;
  canchaIds.push(...club.ids);
  const otro = await crearComplejo('Otro club', ['Cancha A']);
  otroComplejo = { id: otro.id, canchaId: otro.ids[0] };
});

afterAll(async () => {
  await prisma.$executeRawUnsafe('TRUNCATE usuarios CASCADE');
  await prisma.$executeRawUnsafe('TRUNCATE intentos');
  await prisma.$disconnect();
  await app.close();
});

describe('PUT /partidos/{id}/resultado y POST /torneos/{id}/finalizar', () => {
  it('un torneo completo de 14 parejas, desde las zonas hasta los puntos', async () => {
    const t = await torneo(14);
    let f = await ver(t.id);
    expect(f.zonas.map((z) => z.posiciones.length)).toEqual([3, 3, 4, 4]);
    expect(f.partidos).toHaveLength(21);

    // W.O. en el primer partido, un abandono en el segundo; el resto lo gana la pareja 1.
    const [p1, p2] = f.partidos;
    f = await cargarBien(p1.id, { tipo: 'WO', ganador: 2 });
    expect(f.partidos[0]).toMatchObject({
      resultado: 'WO',
      ganador: 2,
      sets: sets([0, 6], [0, 6]),
    });
    f = await cargarBien(p2.id, { tipo: 'ABANDONO', ganador: 1, sets: sets([4, 6], [3, 2]) });
    expect(f.partidos[1]).toMatchObject({
      resultado: 'ABANDONO',
      ganador: 1,
      sets: sets([4, 6], [6, 2], [6, 0]),
    });

    f = await jugar(
      t.id,
      () => GANA1,
      (p) => p.zona !== null,
    );
    expect(f.zonas.flatMap((z) => z.posiciones.map((p) => p.clasifica))).toEqual([
      true,
      true,
      false,
      true,
      true,
      false,
      true,
      true,
      false,
      false,
      true,
      true,
      false,
      false,
    ]);
    const cuartos = f.partidos.filter((p) => p.ronda === 'CUARTOS');
    expect(cuartos).toHaveLength(4);
    expect(cuartos.every((p) => p.pareja1 && p.pareja2)).toBe(true);
    expect(f.partidos.find((p) => p.ronda === 'FINAL')).toMatchObject({ pareja1: null });

    // Sin un resultado no se puede finalizar.
    f = await jugar(
      t.id,
      () => GANA2,
      (p) => p.ronda !== 'FINAL',
    );
    const final = f.partidos.find((p) => p.ronda === 'FINAL')!;
    const falta = await pedir('POST', `/torneos/${t.id}/finalizar`, ana.token);
    expect(error(falta)).toEqual([409, 'ESTADO_INVALIDO']);
    expect(detalles(falta).map((d) => d.field)).toEqual([final.id]);

    f = await cargarBien(final.id, GANA1);
    const r = await pedir('POST', `/torneos/${t.id}/finalizar`, ana.token);
    expect(r.status).toBe(200);
    expect(torneoSchema.parse(r.cuerpo).estado).toBe('FINALIZADO');

    const puntajes = await prisma.puntaje.findMany({ where: { torneoId: t.id } });
    const porInstancia = (i: string) => puntajes.filter((p) => p.instancia === i);
    expect(porInstancia('CAMPEON').map((p) => p.puntos)).toEqual([1000, 1000]);
    expect(porInstancia('FINALISTA')).toHaveLength(2);
    expect(porInstancia('SEMIFINAL')).toHaveLength(4);
    expect(porInstancia('CUARTOS')).toHaveLength(8);
    expect(porInstancia('ZONA').every((p) => p.puntos === 100)).toBe(true);
    expect(puntajes).toHaveLength(28);
    expect(new Set(puntajes.map((p) => p.anio))).toEqual(
      new Set([Number(fechaDe(t.dia).slice(0, 4))]),
    );
    const campeona = final.pareja1!.id;
    const jugadoresCampeones = await prisma.parejaJugador.findMany({
      where: { parejaId: campeona },
    });
    expect(
      porInstancia('CAMPEON')
        .map((p) => p.jugadorId)
        .sort(),
    ).toEqual(jugadoresCampeones.map((j) => j.jugadorId).sort());
    const ranking = await prisma.ranking.findMany({ where: { circuitoId } });
    expect(ranking.find((x) => x.jugadorId === jugadoresCampeones[0].jugadorId)?.puntos).toBe(1000);

    // Después de finalizar no se corrige ni se vuelve a finalizar.
    expect(error(await cargar(final.id, GANA2))).toEqual([409, 'ESTADO_INVALIDO']);
    expect(error(await pedir('POST', `/torneos/${t.id}/finalizar`, ana.token))).toEqual([
      409,
      'ESTADO_INVALIDO',
    ]);
    expect(await prisma.puntaje.count({ where: { torneoId: t.id } })).toBe(28);
  });

  it('zona única: no se puede finalizar si falta un resultado, ni corregir después', async () => {
    const t = await torneo(3);
    const [a, b, c] = (await ver(t.id)).partidos;
    await cargarBien(a.id, GANA1);
    await cargarBien(b.id, GANA1);
    expect(error(await pedir('POST', `/torneos/${t.id}/finalizar`, ana.token))).toEqual([
      409,
      'ESTADO_INVALIDO',
    ]);
    await cargarBien(c.id, GANA1);
    expect((await pedir('POST', `/torneos/${t.id}/finalizar`, ana.token)).status).toBe(200);
    const puntos = (await prisma.puntaje.findMany({ where: { torneoId: t.id } })).map(
      (p) => p.puntos,
    );
    expect(puntos.sort((x, y) => y - x)).toEqual([1000, 1000, 800, 800, 100, 100]);
    expect(error(await cargar(a.id, GANA2))).toEqual([409, 'ESTADO_INVALIDO']);
  });

  it('valida los sets, pide las dos parejas y el torneo en juego', async () => {
    const t = await torneo(8, { iniciar: false });
    const f = await ver(t.id);
    expect(error(await cargar(f.partidos[0].id, GANA1))).toEqual([409, 'ESTADO_INVALIDO']);
    await pedir('POST', `/torneos/${t.id}/iniciar`, ana.token);
    const malo = await cargar(f.partidos[0].id, { tipo: 'NORMAL', sets: sets([6, 4], [6, 5]) });
    expect(error(malo)).toEqual([400, 'VALIDACION']);
    expect(detalles(malo)[0].field).toBe('sets.1');
    expect(error(await cargar(f.partidos[0].id, { tipo: 'WO' }))).toEqual([400, 'VALIDACION']);
    const sinParejas = f.partidos.find((p) => !p.pareja1)!;
    expect(error(await cargar(sinParejas.id, GANA1))).toEqual([409, 'ESTADO_INVALIDO']);
    // Repetir la misma carga no cambia nada (EC-28).
    const una = await cargarBien(f.partidos[0].id, GANA1);
    expect(await cargarBien(f.partidos[0].id, GANA1)).toEqual(una);
  });

  it('EC-25: con los datos de otro dueño responde NO_ENCONTRADO', async () => {
    const t = await torneo(3);
    const [p] = (await ver(t.id)).partidos;
    expect(error(await cargar(p.id, GANA1, beto.token))).toEqual([404, 'NO_ENCONTRADO']);
    expect(error(await pedir('POST', `/torneos/${t.id}/finalizar`, beto.token))).toEqual([
      404,
      'NO_ENCONTRADO',
    ]);
    expect(
      error(
        await pedir('GET', `/agenda?complejoId=${complejoId}&fecha=${fechaDe(t.dia)}`, beto.token),
      ),
    ).toEqual([404, 'NO_ENCONTRADO']);
  });
});

describe('Correcciones (SDD 4.7)', () => {
  it('una corrección que cambia los clasificados pide confirmación y borra solo lo indicado', async () => {
    const t = await torneo(8); // zonas A y B de 4, semifinales y final
    let f = await jugar(t.id);
    const numero = (n: number) => f.partidos.find((p) => p.numero === n)!;
    const [semi1, semi2, final] = f.partidos.filter((p) => p.ronda);

    // En la llave: cambia el ganador de una semifinal, cae solo la final.
    const r1 = await cargar(semi1.id, GANA2);
    expect(error(r1)).toEqual([409, 'RESULTADOS_AFECTADOS']);
    expect(detalles(r1)).toEqual([{ field: final.id, message: 'Partido 11 (final): 6-3 6-4' }]);
    expect((await ver(t.id)).partidos).toEqual(f.partidos); // sin confirmar no cambia nada
    f = await cargarBien(semi1.id, { ...GANA2, confirmarBorrado: true });
    expect(numero(11)).toMatchObject({ resultado: null, pareja1: semi1.pareja2 });
    expect(numero(10).resultado).toBe('NORMAL');

    // En la zona A: cambia el ganador del primer partido; cambian los de la 2da ronda y la llave.
    const r2 = await cargar(numero(1).id, GANA2);
    expect(error(r2)).toEqual([409, 'RESULTADOS_AFECTADOS']);
    const listados = detalles(r2).map((d) => d.field);
    expect(listados.sort()).toEqual([numero(3).id, numero(4).id, semi1.id, semi2.id].sort());
    f = await cargarBien(numero(1).id, { ...GANA2, confirmarBorrado: true });
    expect(f.partidos.filter((p) => p.resultado).map((p) => p.numero)).toEqual([1, 2, 5, 6, 7, 8]);
    // Semifinales A1-B2 y B1-A2: se vacían los lugares de la zona A; los de la B quedan.
    expect(numero(9)).toMatchObject({
      pareja1: null,
      pareja2: semi1.pareja2,
      origen1: '1ro de zona A',
    });
    expect(numero(10)).toMatchObject({
      pareja1: semi2.pareja1,
      pareja2: null,
      origen2: '2do de zona A',
    });
    expect(numero(11)).toMatchObject({ pareja1: null, pareja2: null });
    expect(numero(3).pareja1?.id).toBe(numero(1).pareja2?.id);

    // Una corrección que no cambia quién avanza no borra nada.
    f = await jugar(t.id);
    expect(f.partidos.every((p) => p.resultado)).toBe(true);
    f = await cargarBien(numero(10).id, { tipo: 'NORMAL', sets: sets([7, 5], [6, 0]) });
    expect(f.partidos.every((p) => p.resultado)).toBe(true);
  });
});

describe('DELETE /parejas/{id} con el torneo en juego y POST /parejas/{id}/reemplazo', () => {
  it('la retirada pierde por W.O. lo que le queda; si se cruzan dos, avanza la primera', async () => {
    const t = await torneo(8);
    let f = await ver(t.id);
    const [m1, m2] = f.partidos;
    const a = m1.pareja1!.id;
    const b = m2.pareja1!.id;
    expect((await pedir('DELETE', `/parejas/${a}`, ana.token)).status).toBe(204);
    expect((await pedir('DELETE', `/parejas/${a}`, ana.token)).status).toBe(204);
    expect((await pedir('DELETE', `/parejas/${b}`, ana.token)).status).toBe(204);
    f = await ver(t.id);
    expect(f.partidos[0]).toMatchObject({ resultado: 'WO', ganador: 2 });
    expect(f.partidos[1]).toMatchObject({ resultado: 'WO', ganador: 2 });
    // Perdedores contra perdedores: las dos retiradas, avanza la que figura primera.
    expect(f.partidos[3]).toMatchObject({
      pareja1: { id: a },
      pareja2: { id: b },
      resultado: 'WO',
      ganador: 1,
    });
    expect(f.partidos[2].resultado).toBeNull();
    const parejas = z
      .array(parejaSchema)
      .parse((await pedir('GET', `/torneos/${t.id}/parejas`, ana.token)).cuerpo);
    expect(parejas.find((p) => p.id === a)?.estado).toBe('RETIRADA');
    expect(parejas.filter((p) => p.estado !== 'ANULADA')).toHaveLength(8);
  });

  it('una pareja que ya jugó no se puede reemplazar; la nueva cumple las reglas y toma su lugar', async () => {
    const t = await torneo(6);
    const f = await ver(t.id);
    const [p1] = f.partidos;
    await cargarBien(p1.id, GANA1);
    const jugo = p1.pareja1!.id;
    const nueva = { jugadores: [{ jugadorId: await jugador() }, { jugadorId: await jugador() }] };
    expect(error(await pedir('POST', `/parejas/${jugo}/reemplazo`, ana.token, nueva))).toEqual([
      409,
      'ESTADO_INVALIDO',
    ]);

    const libre = f.partidos.find((p) => p.zona === 'B')!.pareja1!.id;
    const deSexta = {
      jugadores: [{ jugadorId: await jugador(6) }, { jugadorId: await jugador() }],
    };
    expect(error(await pedir('POST', `/parejas/${libre}/reemplazo`, ana.token, deSexta))).toEqual([
      409,
      'NO_CUMPLE_REGLAS',
    ]);
    expect(error(await pedir('POST', `/parejas/${libre}/reemplazo`, beto.token, nueva))).toEqual([
      404,
      'NO_ENCONTRADO',
    ]);

    const r = await pedir('POST', `/parejas/${libre}/reemplazo`, ana.token, nueva);
    expect(r.status).toBe(201);
    const creada = parejaSchema.parse(r.cuerpo);
    expect(creada).toMatchObject({ estado: 'CONFIRMADA', origen: 'MANUAL', jugo: false });
    const despues = await ver(t.id);
    const zonaB = despues.zonas.find((x) => x.letra === 'B')!;
    expect(zonaB.posiciones.map((p) => p.pareja.id)).toContain(creada.id);
    expect(despues.partidos.flatMap((p) => [p.pareja1?.id, p.pareja2?.id])).not.toContain(libre);
    expect(despues.desactualizado).toBe(false);
    const lista = z
      .array(parejaSchema)
      .parse((await pedir('GET', `/torneos/${t.id}/parejas`, ana.token)).cuerpo);
    expect(lista.map((p) => p.id)).not.toContain(libre);
    expect(lista.find((p) => p.id === jugo)?.jugo).toBe(true);
  });
});

describe('Avisos y agenda', () => {
  it('avisa PARTIDOS_SUPERPUESTOS cuando un partido de la llave se define con un jugador ocupado', async () => {
    const t = await torneo(6); // dos zonas de 3: semifinales a la misma hora
    let f = await ver(t.id);
    const semis = f.partidos.filter((p) => p.ronda === 'SEMIFINAL');
    expect(semis[0].inicio).toBe(semis[1].inicio);
    // El 1ro de la zona A (gana todo) también juega otro torneo, en otro complejo.
    const primera = await prisma.pareja.findFirstOrThrow({
      where: { torneoId: t.id, ordenEnZona: 1, zona: { letra: 'A' } },
      include: { jugadores: true },
    });
    const otro = await torneo(3, {
      enDia: t.dia,
      complejo: otroComplejo.id,
      canchas: [otroComplejo.canchaId],
      iniciar: false,
      primera: [primera.jugadores[0].jugadorId, await jugador()],
    });
    const jugadorId = primera.jugadores[0].jugadorId;
    const conEl = { jugadores: { some: { jugadorId } } };
    const suyo = await prisma.partido.findFirstOrThrow({
      where: { torneoId: otro.id, OR: [{ pareja1: conEl }, { pareja2: conEl }] },
    });
    const movido = await pedir('PATCH', `/partidos/${suyo.id}`, ana.token, {
      inicio: semis[0].inicio,
    });
    expect(movido.status).toBe(200);

    // Con la zona A terminada su 1ro ya está en la semifinal, sin esperar a la zona B: el aviso
    // general lo marca, y el que nombra el partido llega cuando se sabe quién juega.
    const zonaA = f.partidos.filter((p) => p.zona === 'A');
    for (const p of zonaA.slice(0, -1)) f = await cargarBien(p.id, GANA1);
    expect(f.avisos.map((a) => a.codigo)).not.toContain('PARTIDOS_SUPERPUESTOS');
    f = await cargarBien(zonaA[zonaA.length - 1].id, GANA1);
    expect(f.partidos.filter((p) => p.zona === 'B').every((p) => !p.resultado)).toBe(true);
    expect(f.partidos.find((p) => p.id === semis[0].id)?.pareja1?.id).toBe(primera.id);
    expect(f.avisos.map((a) => a.codigo)).toContain('PARTIDOS_SUPERPUESTOS');
    for (const p of f.partidos.filter((x) => x.zona === 'B')) f = await cargarBien(p.id, GANA1);
    const aviso = f.avisos.find((a) => a.codigo === 'PARTIDOS_SUPERPUESTOS');
    expect(aviso?.mensaje).toMatch(/partido \d/);
  });

  it('GET /agenda: un complejo de 6:00 a 6:00, por horario y cancha, sin cancelados', async () => {
    const t = await torneo(3);
    const [a, b, c] = (await ver(t.id)).partidos;
    const mover = (id: string, inicio: string, canchaId = canchaIds[0]) =>
      pedir('PATCH', `/partidos/${id}`, ana.token, { inicio, canchaId });
    await mover(a.id, aLas(t.dia, 5, 59)); // es del día anterior
    await mover(b.id, aLas(t.dia, 29, 59)); // 5:59 del día siguiente: todavía es este día
    await mover(c.id, aLas(t.dia, 6), canchaIds[1]);
    const cancelado = await torneo(3, { enDia: t.dia + 100 });
    const [x] = (await ver(cancelado.id)).partidos;
    await mover(x.id, aLas(t.dia, 7));
    await pedir('POST', `/torneos/${cancelado.id}/cancelar`, ana.token);

    const r = await pedir(
      'GET',
      `/agenda?complejoId=${complejoId}&fecha=${fechaDe(t.dia)}`,
      ana.token,
    );
    expect(r.status).toBe(200);
    const agenda = z.array(partidoAgendaSchema).parse(r.cuerpo);
    expect(agenda.map((p) => p.partido.id)).toEqual([c.id, b.id]);
    expect(agenda[0]).toMatchObject({
      torneo: { id: t.id, estado: 'EN_JUEGO' },
      partido: { cancha: 'Cancha 2', complejo: 'Club' },
    });
    const anterior = z
      .array(partidoAgendaSchema)
      .parse(
        (
          await pedir(
            'GET',
            `/agenda?complejoId=${complejoId}&fecha=${fechaDe(t.dia - 1)}`,
            ana.token,
          )
        ).cuerpo,
      );
    expect(anterior.map((p) => p.partido.id)).toContain(a.id);
    expect(
      error(await pedir('GET', `/agenda?complejoId=${complejoId}&fecha=31-12-2026`, ana.token)),
    ).toEqual([400, 'VALIDACION']);
  });
});

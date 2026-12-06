import { azarCon, mezclar, type Azar } from './azar';
import {
  programarHorarios,
  type CanchaHorario,
  type DatosHorarios,
  type PartidoFijo,
  type PartidoLlaveHorario,
  type PartidoZonaHorario,
  type Programacion,
  type TorneoHorario,
  type ZonaHorario,
} from './horarios';

const M = 90 * 60_000;
const hora = (h: number, m = 0, dia = 12): Date => new Date(Date.UTC(2026, 11, dia, h + 3, m)); // hora argentina
const jornada = (desde: number, turnos: number, dia = 12) => ({
  inicio: hora(desde, 0, dia),
  fin: new Date(hora(desde, 0, dia).getTime() + turnos * M),
});

type Pareja = [string, string];
const pareja = (p: Pareja) => ({ id: p.join('+'), jugadorIds: p });
const partido = (id: string, ronda: number, a?: Pareja, b?: Pareja): PartidoZonaHorario => ({
  id,
  ronda,
  parejas: a && b ? [pareja(a), pareja(b)] : null,
});

// SDD 4.2: partidos de una zona según la cantidad de parejas (en orden de ranking).
function zona(id: string, torneoId: string, parejas: Pareja[], unica: boolean): ZonaHorario {
  const [a, b, c, d] = parejas;
  if (parejas.length === 3) {
    return {
      id,
      torneoId,
      partidos: [
        partido(`${id}-1`, 1, a, c),
        partido(`${id}-2`, 2, b, c),
        partido(`${id}-3`, 3, a, b),
      ],
    };
  }
  if (parejas.length === 4 && !unica) {
    return {
      id,
      torneoId,
      partidos: [
        partido(`${id}-1`, 1, a, d),
        partido(`${id}-2`, 1, b, c),
        partido(`${id}-3`, 2),
        partido(`${id}-4`, 2),
      ],
    };
  }
  // Todos contra todos, método del círculo (con 5, una pareja descansa por ronda).
  const lista: Array<Pareja | null> = parejas.length % 2 ? [...parejas, null] : [...parejas];
  const partidos: PartidoZonaHorario[] = [];
  for (let r = 0; r < lista.length - 1; r++) {
    for (let i = 0; i < lista.length / 2; i++) {
      const x = lista[i];
      const y = lista[lista.length - 1 - i];
      if (x && y) partidos.push(partido(`${id}-${partidos.length + 1}`, r + 1, x, y));
    }
    lista.splice(1, 0, lista.pop() ?? null);
  }
  return { id, torneoId, partidos };
}

// SDD 4.2 y 4.5, simplificado: zonas de 3 primero y llave con los byes al final.
function fixture(
  torneoId: string,
  parejas: Pareja[],
): { zonas: ZonaHorario[]; llave: PartidoLlaveHorario[] } {
  const n = parejas.length;
  const cantidad = n <= 5 ? 1 : Math.ceil(n / 4);
  const zonas: ZonaHorario[] = [];
  let usadas = 0;
  for (let z = 0; z < cantidad; z++) {
    const tam = cantidad === 1 ? n : z < 4 * cantidad - n ? 3 : 4;
    zonas.push(
      zona(`${torneoId}-Z${z}`, torneoId, parejas.slice(usadas, usadas + tam), cantidad === 1),
    );
    usadas += tam;
  }
  if (cantidad === 1) return { zonas, llave: [] };
  const tamLlave = 2 ** Math.ceil(Math.log2(2 * cantidad));
  const clasificados = 2 * cantidad + Math.min(tamLlave - 2 * cantidad, cantidad);
  const llave: PartidoLlaveHorario[] = [];
  let ronda: Array<string | null> = Array.from({ length: tamLlave / 2 }, (_, i) => {
    if (i >= clasificados - tamLlave / 2) return null;
    llave.push({ id: `${torneoId}-L1-${i}`, torneoId, anteriores: [null, null] });
    return `${torneoId}-L1-${i}`;
  });
  for (let r = 2; ronda.length > 1; r++) {
    ronda = Array.from({ length: ronda.length / 2 }, (_, i) => {
      const id = `${torneoId}-L${r}-${i}`;
      llave.push({ id, torneoId, anteriores: [ronda[2 * i], ronda[2 * i + 1]] });
      return id;
    });
  }
  return { zonas, llave };
}

// Revisa los límites de la SDD 4.6 sobre una programación.
function verificar(datos: DatosHorarios, prog: Programacion): void {
  // Junta los errores y compara una sola vez: un expect por par de partidos es muy lento.
  const errores: string[] = [];
  const revisar = (ok: boolean, error: string) => {
    if (!ok) errores.push(error);
  };
  const complejo = new Map(datos.canchas.map((c) => [c.id, c.complejoId]));
  const dia = (ms: number) => new Date(ms - 3 * 3_600_000).toISOString().slice(0, 10);
  const torneo = new Map(datos.torneos.map((t) => [t.id, t]));
  const inicio = (id: string) => prog.horarios.get(id)?.inicio.getTime();
  const porCancha = new Map<string, number[]>();
  const porJugador = new Map<string, Array<{ t: number; c: string; g?: string }>>();
  // g: la segunda ronda de una zona de 4 reserva a los 8 jugadores para sus dos partidos.
  const ocupar = (cancha: string, t: number, jugadores: string[], g?: string) => {
    porCancha.set(cancha, [...(porCancha.get(cancha) ?? []), t]);
    for (const j of new Set(jugadores)) {
      porJugador.set(j, [...(porJugador.get(j) ?? []), { t, c: complejo.get(cancha) ?? '', g }]);
    }
  };
  for (const f of datos.fijos) ocupar(f.canchaId, f.inicio.getTime(), f.jugadorIds);

  const enTurno = (torneoId: string, id: string) => {
    const h = prog.horarios.get(id);
    if (!h) return;
    const t = torneo.get(torneoId) as TorneoHorario;
    revisar(t.canchaIds.includes(h.canchaId), `${id}: cancha ajena al torneo`);
    revisar(complejo.get(h.canchaId) === h.complejoId, `${id}: complejo equivocado`);
    const ms = h.inicio.getTime();
    const entra = t.jornadas.some(
      (j) =>
        ms >= j.inicio.getTime() &&
        ms + M <= j.fin.getTime() &&
        (ms - j.inicio.getTime()) % M === 0,
    );
    revisar(entra, `${id}: fuera de los turnos`);
  };

  const finZonas = new Map<string, number>();
  for (const z of datos.zonas) {
    const jugadoresZona = z.partidos.flatMap((p) => p.parejas?.flatMap((x) => x.jugadorIds) ?? []);
    const complejos = new Set<string>();
    for (const p of z.partidos) {
      const h = prog.horarios.get(p.id);
      if (!h) continue;
      enTurno(z.torneoId, p.id);
      complejos.add(h.complejoId);
      ocupar(
        h.canchaId,
        h.inicio.getTime(),
        p.parejas ? p.parejas.flatMap((x) => x.jugadorIds) : jugadoresZona,
        p.parejas ? undefined : `${z.id}/${p.ronda}`,
      );
      finZonas.set(z.torneoId, Math.max(finZonas.get(z.torneoId) ?? 0, h.inicio.getTime() + M));
      // Cada ronda va después de la anterior.
      for (const q of z.partidos.filter((x) => x.ronda < p.ronda)) {
        const t = inicio(q.id);
        revisar(
          t !== undefined && t + M <= h.inicio.getTime(),
          `${p.id}: antes de la ronda anterior`,
        );
      }
    }
    revisar(complejos.size <= 1, `${z.id}: en varios complejos`);
    const t = torneo.get(z.torneoId) as TorneoHorario;
    const sedeTieneCanchas = t.canchaIds.some((c) => complejo.get(c) === t.sedeId);
    if (
      datos.zonas.filter((x) => x.torneoId === z.torneoId).length === 1 &&
      sedeTieneCanchas &&
      complejos.size
    ) {
      revisar(complejos.has(t.sedeId), `${z.id}: zona única fuera de la sede`);
    }
  }
  for (const b of datos.llave) {
    const h = prog.horarios.get(b.id);
    if (!h) continue;
    enTurno(b.torneoId, b.id);
    ocupar(h.canchaId, h.inicio.getTime(), []);
    revisar(
      h.inicio.getTime() >= (finZonas.get(b.torneoId) ?? 0),
      `${b.id}: antes del fin de las zonas`,
    );
    for (const a of b.anteriores) {
      if (!a) continue;
      const t = inicio(a);
      revisar(t !== undefined && t + M <= h.inicio.getTime(), `${b.id}: antes de ${a}`);
    }
  }

  for (const lista of porCancha.values()) {
    lista.sort((a, b) => a - b);
    for (let i = 1; i < lista.length; i++)
      revisar(lista[i] - lista[i - 1] >= M, 'cancha con dos partidos a la vez');
  }
  for (const [j, lista] of porJugador) {
    for (let i = 0; i < lista.length; i++) {
      for (let k = i + 1; k < lista.length; k++) {
        const [a, b] = [lista[i], lista[k]];
        if (a.g && a.g === b.g) continue;
        const minimo = a.c !== b.c && dia(a.t) === dia(b.t) ? 2 * M : M;
        revisar(
          Math.abs(a.t - b.t) >= minimo,
          `${j}: dos partidos a la vez o sin turno para viajar`,
        );
      }
    }
  }
  expect(errores).toEqual([]);
}

const parejas = (prefijo: string, n: number): Pareja[] =>
  Array.from({ length: n }, (_, i) => [`${prefijo}${2 * i}`, `${prefijo}${2 * i + 1}`]);
const hhmm = (d: Date | undefined) =>
  d && new Date(d.getTime() - 3 * 3_600_000).toISOString().slice(11, 16);

describe('programarHorarios (SDD 4.6)', () => {
  it('ejemplo de la SDD: 8 parejas, 2 canchas y una jornada desde las 9:00', () => {
    const p = parejas('j', 8);
    const datos: DatosHorarios = {
      torneos: [{ id: 'T', sedeId: 'S', canchaIds: ['c1', 'c2'], jornadas: [jornada(9, 6)] }],
      canchas: [
        { id: 'c1', complejoId: 'S' },
        { id: 'c2', complejoId: 'S' },
      ],
      zonas: [
        zona('A', 'T', [p[0], p[3], p[4], p[7]], false),
        zona('B', 'T', [p[1], p[2], p[5], p[6]], false),
      ],
      llave: [
        { id: 's1', torneoId: 'T', anteriores: [null, null] },
        { id: 's2', torneoId: 'T', anteriores: [null, null] },
        { id: 'f', torneoId: 'T', anteriores: ['s1', 's2'] },
      ],
      fijos: [],
    };
    const prog = programarHorarios(datos, 1);
    const horas = Object.fromEntries([...prog.horarios].map(([id, h]) => [id, hhmm(h?.inicio)]));
    expect(horas).toEqual({
      'A-1': '09:00',
      'A-2': '09:00',
      'A-3': '10:30',
      'A-4': '10:30',
      'B-1': '12:00',
      'B-2': '12:00',
      'B-3': '13:30',
      'B-4': '13:30',
      s1: '15:00',
      s2: '15:00',
      f: '16:30',
    });
    expect(prog.avisos.map((a) => a.codigo)).not.toContain('TURNOS_INSUFICIENTES');
    verificar(datos, prog);
  });

  it('sin turnos suficientes, los partidos quedan sin horario con TURNOS_INSUFICIENTES', () => {
    const p = parejas('j', 8);
    const { zonas, llave } = fixture('T', p);
    const datos: DatosHorarios = {
      torneos: [{ id: 'T', sedeId: 'S', canchaIds: ['c1', 'c2'], jornadas: [jornada(9, 5)] }],
      canchas: [
        { id: 'c1', complejoId: 'S' },
        { id: 'c2', complejoId: 'S' },
      ],
      zonas,
      llave,
      fijos: [],
    };
    const prog = programarHorarios(datos, 1);
    const sinHorario = [...prog.horarios].filter(([, h]) => !h).map(([id]) => id);
    expect(sinHorario).toEqual([llave[2].id]);
    expect(prog.avisos).toContainEqual(
      expect.objectContaining({ codigo: 'TURNOS_INSUFICIENTES', partidoIds: sinHorario }),
    );
    verificar(datos, prog);
  });

  it('respeta los partidos fijos: ocupan su cancha y a sus jugadores', () => {
    const p = parejas('j', 8);
    const { zonas, llave } = fixture('T', p);
    const fijos: PartidoFijo[] = [
      { canchaId: 'c1', inicio: hora(9), jugadorIds: ['x1', 'x2'] },
      { canchaId: 'c3', inicio: hora(10, 30), jugadorIds: [p[0][0], 'x3'] },
    ];
    const datos: DatosHorarios = {
      torneos: [{ id: 'T', sedeId: 'S', canchaIds: ['c1', 'c2'], jornadas: [jornada(9, 10)] }],
      canchas: [
        { id: 'c1', complejoId: 'S' },
        { id: 'c2', complejoId: 'S' },
        { id: 'c3', complejoId: 'S' },
      ],
      zonas,
      llave,
      fijos,
    };
    const prog = programarHorarios(datos, 1);
    expect([...prog.horarios.values()].every((h) => h)).toBe(true);
    verificar(datos, prog);
  });

  it('semifinales y final fuera de la sede, con FUERA_DE_SEDE, cuando la sede no tiene lugar', () => {
    const { zonas, llave } = fixture('T', parejas('j', 8));
    const datos: DatosHorarios = {
      torneos: [{ id: 'T', sedeId: 'S', canchaIds: ['s1', 'o1', 'o2'], jornadas: [jornada(9, 6)] }],
      canchas: [
        { id: 's1', complejoId: 'S' },
        { id: 'o1', complejoId: 'O' },
        { id: 'o2', complejoId: 'O' },
      ],
      zonas,
      llave,
      fijos: Array.from({ length: 6 }, (_, i) => ({
        canchaId: 's1',
        inicio: hora(9, 90 * i),
        jugadorIds: [],
      })),
    };
    const prog = programarHorarios(datos, 1);
    expect([...prog.horarios.values()].every((h) => h?.complejoId === 'O')).toBe(true);
    expect(prog.avisos).toContainEqual(
      expect.objectContaining({
        codigo: 'FUERA_DE_SEDE',
        partidoIds: expect.arrayContaining(llave.map((b) => b.id)),
      }),
    );
    verificar(datos, prog);
  });

  it('las semifinales y la final van en la sede aunque el resto se juegue en otro complejo', () => {
    const { zonas, llave } = fixture('T', parejas('j', 8));
    const datos: DatosHorarios = {
      torneos: [{ id: 'T', sedeId: 'S', canchaIds: ['s1', 'o1', 'o2'], jornadas: [jornada(9, 8)] }],
      canchas: [
        { id: 's1', complejoId: 'S' },
        { id: 'o1', complejoId: 'O' },
        { id: 'o2', complejoId: 'O' },
      ],
      zonas,
      llave,
      fijos: [],
    };
    const prog = programarHorarios(datos, 1);
    for (const b of llave) expect(prog.horarios.get(b.id)?.complejoId).toBe('S');
    expect(prog.avisos.map((a) => a.codigo)).not.toContain('FUERA_DE_SEDE');
    verificar(datos, prog);
  });

  // Un jugador en dos torneos de zona única de 3: en T1 juega las rondas 1 y 3 (9:00 y 12:00).
  // En T2 juega las rondas 1 y 2, así que T2 empieza cuando puede jugar dos turnos seguidos.
  const viaje = (complejoT2: string) => {
    const t1: Pareja[] = [
      ['X', 'a'],
      ['b', 'c'],
      ['d', 'e'],
    ];
    const t2: Pareja[] = [
      ['f', 'g'],
      ['h', 'i'],
      ['X', 'k'],
    ];
    const datos: DatosHorarios = {
      torneos: [
        { id: 'T1', sedeId: 'C1', canchaIds: ['c1'], jornadas: [jornada(9, 8)] },
        { id: 'T2', sedeId: complejoT2, canchaIds: ['c2'], jornadas: [jornada(9, 8)] },
      ],
      canchas: [
        { id: 'c1', complejoId: 'C1' },
        { id: 'c2', complejoId: complejoT2 },
      ],
      zonas: [zona('U1', 'T1', t1, true), zona('U2', 'T2', t2, true)],
      llave: [],
      fijos: [],
    };
    const prog = programarHorarios(datos, 1);
    verificar(datos, prog);
    return prog;
  };

  it('viajes: entre partidos del mismo día en complejos distintos queda un turno libre', () => {
    expect(hhmm(viaje('C1').horarios.get('U2-1')?.inicio)).toBe('13:30');
    expect(hhmm(viaje('C2').horarios.get('U2-1')?.inicio)).toBe('15:00');
  });

  it('viajes en la llave: contra los partidos de zona que la definen', () => {
    // Una zona en cada complejo por falta de lugar; la llave en la sede espera un turno tras la zona del otro.
    const { zonas, llave } = fixture('T', parejas('j', 8));
    const datos: DatosHorarios = {
      torneos: [
        { id: 'T', sedeId: 'S', canchaIds: ['s1', 's2', 'o1', 'o2'], jornadas: [jornada(9, 8)] },
      ],
      canchas: [
        { id: 's1', complejoId: 'S' },
        { id: 's2', complejoId: 'S' },
        { id: 'o1', complejoId: 'O' },
        { id: 'o2', complejoId: 'O' },
      ],
      zonas,
      llave,
      fijos: [],
    };
    const prog = programarHorarios(datos, 1);
    const zonasEn = new Set(zonas.map((z) => prog.horarios.get(z.partidos[0].id)?.complejoId));
    expect(zonasEn).toEqual(new Set(['S', 'O']));
    expect(hhmm(prog.horarios.get(llave[0].id)?.inicio)).toBe('13:30');
    verificar(datos, prog);
  });

  it('avisa PARTIDOS_NO_SEGUIDOS cuando una pareja espera más de 15 minutos', () => {
    const prog = viaje('C2');
    expect(prog.avisos).toContainEqual(
      expect.objectContaining({ codigo: 'PARTIDOS_NO_SEGUIDOS', torneoId: 'T1' }),
    );
  });

  it('es determinista: mismos datos y misma semilla, misma programación', () => {
    const datos = combinacion(azarCon(7));
    expect(programarHorarios(datos, 3)).toEqual(programarHorarios(datos, 3));
  });

  it('capacidad: 6 torneos de 32 parejas en 5 complejos de 6 canchas entran en dos días de 10 turnos', () => {
    const canchas: CanchaHorario[] = Array.from({ length: 30 }, (_, i) => ({
      id: `c${i}`,
      complejoId: `K${i % 5}`,
    }));
    const datos: DatosHorarios = { torneos: [], canchas, zonas: [], llave: [], fijos: [] };
    for (let t = 0; t < 6; t++) {
      datos.torneos.push({
        id: `T${t}`,
        sedeId: `K${t % 5}`,
        canchaIds: canchas.map((c) => c.id),
        jornadas: [jornada(9, 10, 12), jornada(9, 10, 13)],
      });
      const f = fixture(`T${t}`, parejas(`t${t}-`, 32));
      datos.zonas.push(...f.zonas);
      datos.llave.push(...f.llave);
    }
    const prog = programarHorarios(datos, 1);
    expect(prog.horarios.size).toBe(282);
    expect([...prog.horarios.values()].filter((h) => !h)).toHaveLength(0);
    expect(prog.avisos.map((a) => a.codigo)).not.toContain('FUERA_DE_SEDE');
    verificar(datos, prog);
  });

  it('ninguna cancha ni jugador queda con dos partidos a la vez (combinaciones al azar)', () => {
    for (let i = 0; i < 300; i++) verificar(...conProgramacion(combinacion(azarCon(1000 + i)), i));
  });
});

const conProgramacion = (datos: DatosHorarios, semilla: number): [DatosHorarios, Programacion] => [
  datos,
  programarHorarios(datos, semilla),
];

// De 1 a 8 torneos y de 1 a 5 complejos; algunos jugadores en varios torneos y algunos partidos fijos.
function combinacion(azar: Azar): DatosHorarios {
  const entre = (a: number, b: number) => a + Math.floor(azar() * (b - a + 1));
  const canchas: CanchaHorario[] = [];
  const complejos = entre(1, 5);
  for (let k = 0; k < complejos; k++) {
    for (let c = entre(1, 6); c > 0; c--)
      canchas.push({ id: `c${canchas.length}`, complejoId: `K${k}` });
  }
  const datos: DatosHorarios = { torneos: [], canchas, zonas: [], llave: [], fijos: [] };
  const cantidad = entre(1, 8);
  const jugadores = Array.from({ length: cantidad * 40 }, (_, i) => `j${i}`);
  for (let t = 0; t < cantidad; t++) {
    const propias = canchas.filter(() => azar() < 0.6);
    const usadas = propias.length ? propias : [canchas[entre(0, canchas.length - 1)]];
    const dia = entre(12, 13);
    datos.torneos.push({
      id: `T${t}`,
      sedeId: usadas[entre(0, usadas.length - 1)].complejoId,
      canchaIds: usadas.map((c) => c.id),
      jornadas: Array.from({ length: entre(1, 2) }, (_, d) =>
        jornada(entre(8, 11), entre(4, 12), dia + d),
      ),
    });
    // Parejas sin jugadores repetidos dentro del torneo.
    const elegidos = mezclar(jugadores, azar).slice(0, 2 * entre(3, 24));
    const p: Pareja[] = [];
    for (let i = 0; i < elegidos.length; i += 2) p.push([elegidos[i], elegidos[i + 1]]);
    const f = fixture(`T${t}`, p);
    datos.zonas.push(...f.zonas);
    datos.llave.push(...f.llave);
  }
  // Fijos separados por 3 horas: no se pisan entre sí.
  for (let f = entre(0, 3); f > 0; f--) {
    datos.fijos.push({
      canchaId: canchas[entre(0, canchas.length - 1)].id,
      inicio: hora(8 + 3 * f, 0, 12),
      jugadorIds: [jugadores[entre(0, jugadores.length - 1)]],
    });
  }
  return datos;
}

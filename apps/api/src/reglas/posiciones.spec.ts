import { ordenarEntreZonas, tablaDeZona, type PartidoJugado } from './posiciones';
import { resultadoDeSets, resultadoWO, type SetJugado } from './resultados';

const parejas = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, sorteo: i + 1 }));
const jugar = (a: string, b: string, ...sets: SetJugado[]): PartidoJugado => ({
  a,
  b,
  resultado: resultadoDeSets(sets) as NonNullable<ReturnType<typeof resultadoDeSets>>,
});
const wo = (a: string, b: string, ganador: 'A' | 'B'): PartidoJugado => ({
  a,
  b,
  resultado: resultadoWO(ganador),
});
const ids = (f: { id: string }[]) => f.map((x) => x.id);

describe('posiciones (SDD 4.4)', () => {
  it('puntos 2/1/0 y W.O. pierde 0', () => {
    const t = tablaDeZona(parejas(3), [jugar('p1', 'p2', [6, 0], [6, 0]), wo('p2', 'p3', 'B')]);
    expect(Object.fromEntries(t.map((f) => [f.id, f.puntos]))).toEqual({ p1: 2, p2: 1, p3: 2 });
  });

  it('abandono cuenta como perdido jugando: 1 punto', () => {
    const abandono: PartidoJugado = {
      a: 'p1',
      b: 'p2',
      resultado: {
        tipo: 'ABANDONO',
        ganador: 'B',
        sets: [
          [6, 4],
          [2, 6],
          [0, 6],
        ],
        setsA: 1,
        setsB: 2,
        gamesA: 8,
        gamesB: 16,
      },
    };
    const t = tablaDeZona(parejas(3), [abandono]);
    expect(t.find((f) => f.id === 'p1')?.puntos).toBe(1);
    expect(t.find((f) => f.id === 'p2')).toMatchObject({
      puntos: 2,
      difSets: 1,
      difGames: 8,
      gamesFavor: 16,
    });
  });

  it('empate en puntos: diferencia de sets, de games y games a favor', () => {
    // p1, p2 y p3 ganan uno y pierden uno; p4 pierde todo.
    const partidos = [
      jugar('p1', 'p2', [6, 0], [6, 0]),
      jugar('p2', 'p3', [6, 4], [6, 4]),
      jugar('p3', 'p1', [7, 6], [6, 7], [6, 4]),
      jugar('p1', 'p4', [6, 0], [6, 0]),
      jugar('p2', 'p4', [6, 0], [6, 0]),
      jugar('p3', 'p4', [6, 0], [6, 0]),
    ];
    expect(ids(tablaDeZona(parejas(4), partidos))).toEqual(['p1', 'p2', 'p3', 'p4']); // difSets +3, +2, +1
  });

  it('exactamente dos empatadas que jugaron entre sí: arriba la que ganó, aunque tenga peor sorteo', () => {
    // p1 y p2 con 5 puntos y p3 y p4 con 4; p1 y p2 empatan en todo y p2 le ganó a p1. p3 y p4 también: gana p3.
    const zona = [
      { id: 'p1', sorteo: 1 },
      { id: 'p2', sorteo: 2 },
      { id: 'p4', sorteo: 3 },
      { id: 'p3', sorteo: 4 },
    ];
    const g = (a: string, b: string, ganador: 'A' | 'B') =>
      jugar(
        a,
        b,
        ...((ganador === 'A'
          ? [
              [6, 0],
              [6, 0],
            ]
          : [
              [0, 6],
              [0, 6],
            ]) as SetJugado[]),
      );
    const partidos = [
      g('p1', 'p2', 'B'),
      g('p1', 'p3', 'A'),
      g('p1', 'p4', 'A'),
      g('p2', 'p3', 'A'),
      g('p2', 'p4', 'B'),
      g('p3', 'p4', 'A'),
    ];
    const t = tablaDeZona(zona, partidos);
    expect(t.map((f) => f.puntos)).toEqual([5, 5, 4, 4]);
    expect(ids(t)).toEqual(['p2', 'p1', 'p3', 'p4']);
  });

  it('sin cara a cara decide el sorteo', () => {
    const t = tablaDeZona(parejas(4), [
      jugar('p3', 'p4', [6, 0], [6, 0]),
      jugar('p1', 'p2', [6, 0], [6, 0]),
    ]);
    expect(ids(t).slice(0, 2)).toEqual(['p1', 'p3']);
  });

  it('pierde por W.O. su 2.º partido: descalificada y última', () => {
    const t = tablaDeZona(parejas(3), [
      jugar('p1', 'p2', [6, 0], [6, 0]),
      wo('p1', 'p3', 'B'),
      jugar('p2', 'p3', [6, 4], [6, 4]),
    ]);
    expect(t.find((f) => f.id === 'p1')?.descalificada).toBe(true);
    expect(ids(t)[2]).toBe('p1');
  });

  it('W.O. en el primer partido no descalifica', () => {
    const t = tablaDeZona(parejas(3), [wo('p1', 'p2', 'B')]);
    expect(t.every((f) => !f.descalificada)).toBe(true);
  });

  it('entre zonas: mismo orden sin cara a cara', () => {
    const base = { difSets: 0, difGames: 0, gamesFavor: 0, descalificada: false };
    const filas = [
      { id: 'b2', sorteo: 2, puntos: 2, ...base },
      { id: 'a2', sorteo: 5, puntos: 3, ...base },
      { id: 'c2', sorteo: 1, puntos: 2, ...base, difGames: 4 },
      { id: 'd2', sorteo: 9, puntos: 9, ...base, descalificada: true },
    ];
    expect(ids(ordenarEntreZonas(filas))).toEqual(['a2', 'c2', 'b2', 'd2']);
  });

  it('pareja ajena a la zona: error', () => {
    expect(() => tablaDeZona(parejas(3), [wo('p1', 'zz', 'A')])).toThrow(RangeError);
  });
});

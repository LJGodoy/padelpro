import { azarCon } from './azar';
import { armarZonas, partidosDeZona, repartirEnZonas } from './zonas';

describe('reparto en serpentina (SDD 4.2)', () => {
  it.each([
    [
      6,
      [
        [1, 4, 5],
        [2, 3, 6],
      ],
    ],
    [
      7,
      [
        [1, 4, 5],
        [2, 3, 6, 7],
      ],
    ],
    [
      8,
      [
        [1, 4, 5, 8],
        [2, 3, 6, 7],
      ],
    ],
    [
      9,
      [
        [1, 6, 7],
        [2, 5, 8],
        [3, 4, 9],
      ],
    ],
    [
      14,
      [
        [1, 8, 9],
        [2, 7, 10],
        [3, 6, 11, 14],
        [4, 5, 12, 13],
      ],
    ],
  ])('%i parejas', (n, esperado) => {
    expect(repartirEnZonas(n)).toEqual(esperado);
  });

  it('3 a 5 parejas: zona única', () => {
    expect(repartirEnZonas(3)).toEqual([[1, 2, 3]]);
    expect(repartirEnZonas(5)).toEqual([[1, 2, 3, 4, 5]]);
  });
});

describe('partidos de zona', () => {
  it('de 4: 1-4, 2-3 y después ganador-ganador, perdedor-perdedor', () => {
    expect(partidosDeZona(4, false)).toEqual([
      { ronda: 1, a: 1, b: 4 },
      { ronda: 1, a: 2, b: 3 },
      { ronda: 2, a: { ganadorDe: 0 }, b: { ganadorDe: 1 } },
      { ronda: 2, a: { perdedorDe: 0 }, b: { perdedorDe: 1 } },
    ]);
  });

  it('de 3: 1-3, 2-3 y 1-2 en ese orden', () => {
    expect(partidosDeZona(3, false).map((p) => [p.a, p.b])).toEqual([
      [1, 3],
      [2, 3],
      [1, 2],
    ]);
  });

  it.each([
    [4, 6],
    [5, 10],
  ])('única de %i: todos contra todos, una vez por ronda', (n, total) => {
    const partidos = partidosDeZona(n, true);
    expect(partidos).toHaveLength(total);
    const pares = new Set(partidos.map((p) => [p.a, p.b].sort().join('-')));
    expect(pares.size).toBe(total);
    const porRonda = new Map<number, number[]>();
    for (const p of partidos)
      porRonda.set(p.ronda, [...(porRonda.get(p.ronda) ?? []), p.a as number, p.b as number]);
    for (const jugadores of porRonda.values())
      expect(new Set(jugadores).size).toBe(jugadores.length);
  });
});

describe('armarZonas', () => {
  const ids = (n: number, puntos: (i: number) => number) =>
    Array.from({ length: n }, (_, i) => ({ id: `p${i}`, puntos: puntos(i) }));

  it('ordena por puntos y reparte', () => {
    const zonas = armarZonas(
      ids(8, (i) => i * 10),
      azarCon(1),
    ); // p7 tiene más puntos
    expect(zonas.map((z) => z.parejas.map((p) => p.id))).toEqual([
      ['p7', 'p4', 'p3', 'p0'],
      ['p6', 'p5', 'p2', 'p1'],
    ]);
    expect(zonas[0].nombre).toBe('A');
    expect(zonas[0].partidos).toHaveLength(4);
  });

  it('con los mismos puntos decide el sorteo, con números del 1 al n', () => {
    const zonas = armarZonas(
      ids(6, () => 0),
      azarCon(7),
    );
    const todas = zonas.flatMap((z) => z.parejas);
    expect(todas.map((p) => p.sorteo).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(zonas[0].parejas.map((p) => p.sorteo)).toEqual([1, 4, 5]);
    expect(zonas[1].parejas.map((p) => p.sorteo)).toEqual([2, 3, 6]);
  });

  it('misma semilla, mismo resultado', () => {
    const datos = ids(14, () => 0);
    expect(armarZonas(datos, azarCon(42))).toEqual(armarZonas(datos, azarCon(42)));
    expect(armarZonas(datos, azarCon(42))).not.toEqual(armarZonas(datos, azarCon(43)));
  });

  it('zona única de 4 o 5, y menos de 3 falla', () => {
    const [z] = armarZonas(
      ids(5, () => 0),
      azarCon(1),
    );
    expect(z.unica).toBe(true);
    expect(z.partidos).toHaveLength(10);
    expect(() =>
      armarZonas(
        ids(2, () => 0),
        azarCon(1),
      ),
    ).toThrow(RangeError);
  });
});

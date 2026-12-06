import type { Lado, ResultadoPartido } from './resultados';

// SDD 4.4. Los partidos se pasan en el orden en que se juegan en la zona.
export interface PartidoJugado {
  a: string; // id de pareja
  b: string;
  resultado: ResultadoPartido;
}

export interface Fila {
  id: string;
  sorteo: number;
  puntos: number;
  difSets: number;
  difGames: number;
  gamesFavor: number;
  descalificada: boolean;
}

type Orden = Pick<
  Fila,
  'sorteo' | 'puntos' | 'difSets' | 'difGames' | 'gamesFavor' | 'descalificada'
>;

const sinSorteo = (f: Orden): number[] => [
  f.descalificada ? 0 : 1,
  f.puntos,
  f.difSets,
  f.difGames,
  f.gamesFavor,
];

// Negativo si a va antes. Sin el punto 3 (cara a cara): sirve entre zonas.
export function compararFilas(a: Orden, b: Orden): number {
  const x = sinSorteo(a);
  const y = sinSorteo(b);
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return y[i] - x[i];
  return a.sorteo - b.sorteo;
}

export function tablaDeZona(
  parejas: readonly { id: string; sorteo: number }[],
  partidos: readonly PartidoJugado[],
): Fila[] {
  const filas = new Map<string, Fila>(
    parejas.map((p) => [
      p.id,
      {
        id: p.id,
        sorteo: p.sorteo,
        puntos: 0,
        difSets: 0,
        difGames: 0,
        gamesFavor: 0,
        descalificada: false,
      },
    ]),
  );
  const jugados = new Map<string, number>();

  for (const { a, b, resultado: r } of partidos) {
    const lados: [string, Lado, number, number, number, number][] = [
      [a, 'A', r.setsA, r.setsB, r.gamesA, r.gamesB],
      [b, 'B', r.setsB, r.setsA, r.gamesB, r.gamesA],
    ];
    for (const [id, lado, sf, sc, gf, gc] of lados) {
      const fila = filas.get(id);
      if (!fila) throw new RangeError(`Pareja ${id} fuera de la zona`);
      const n = (jugados.get(id) ?? 0) + 1;
      jugados.set(id, n);
      const gana = r.ganador === lado;
      fila.puntos += gana ? 2 : r.tipo === 'WO' ? 0 : 1;
      fila.difSets += sf - sc;
      fila.difGames += gf - gc;
      fila.gamesFavor += gf;
      if (!gana && r.tipo === 'WO' && n >= 2) fila.descalificada = true;
    }
  }

  const ordenadas = [...filas.values()].sort(compararFilas);
  // Exactamente dos empatadas que jugaron entre sí: arriba la que ganó ese partido.
  for (let i = 0; i + 1 < ordenadas.length; i++) {
    const [x, y] = [ordenadas[i], ordenadas[i + 1]];
    const empate = sinSorteo(x).every((v, k) => v === sinSorteo(y)[k]);
    const otra = ordenadas[i + 2];
    if (!empate || (otra && sinSorteo(otra).every((v, k) => v === sinSorteo(x)[k]))) continue;
    if (i > 0 && sinSorteo(ordenadas[i - 1]).every((v, k) => v === sinSorteo(x)[k])) continue;
    const directo = partidos.find(
      (p) => (p.a === x.id && p.b === y.id) || (p.a === y.id && p.b === x.id),
    );
    if (!directo) continue;
    const ganador = directo.resultado.ganador === 'A' ? directo.a : directo.b;
    if (ganador === y.id) [ordenadas[i], ordenadas[i + 1]] = [y, x];
  }
  return ordenadas;
}

// Compara las parejas de distintas zonas (p. ej. todos los segundos) con el mismo orden, sin cara a cara.
export function ordenarEntreZonas<T extends Orden>(filas: readonly T[]): T[] {
  return [...filas].sort(compararFilas);
}

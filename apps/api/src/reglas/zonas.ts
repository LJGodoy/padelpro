import { mezclar, type Azar } from './azar';

// SDD 4.2. Puntos: suma de los puntos de ranking de los dos jugadores (la pone quien llama).
export interface ParejaParaZona {
  id: string;
  puntos: number;
}

export interface ParejaSorteada extends ParejaParaZona {
  sorteo: number; // número de sorteo, de 1 a la cantidad de parejas
}

// Un lado de un partido: puesto 1-based en la zona, o el ganador/perdedor de otro partido
// de la misma zona (índice dentro de Zona.partidos).
export type LadoZona = number | { ganadorDe: number } | { perdedorDe: number };

export interface PartidoZona {
  ronda: number; // desde 1
  a: LadoZona;
  b: LadoZona;
}

export interface Zona {
  nombre: string; // A, B, C...
  unica: boolean;
  parejas: ParejaSorteada[]; // en orden de ranking: el puesto es índice + 1
  partidos: PartidoZona[];
}

export function cantidadDeZonas(parejas: number): number {
  return parejas <= 5 ? 1 : Math.ceil(parejas / 4);
}

// Las zonas de 3 son las primeras. Zonas de 4 y 5 solo existen como zona única (5).
function tamanos(parejas: number): number[] {
  const zonas = cantidadDeZonas(parejas);
  const de3 = parejas <= 5 ? 0 : 4 * zonas - parejas;
  return Array.from({ length: zonas }, (_, i) => (parejas <= 5 ? parejas : i < de3 ? 3 : 4));
}

// Serpentina por puestos del ranking (1-based). Una zona llena se saltea: así, en la cuarta vuelta
// no entran las de 3.
export function repartirEnZonas(parejas: number): number[][] {
  const cupos = tamanos(parejas);
  const zonas: number[][] = cupos.map(() => []);
  let puesto = 1;
  for (let vuelta = 0; puesto <= parejas; vuelta++) {
    const orden = zonas.map((_, i) => i);
    if (vuelta % 2 === 1) orden.reverse();
    for (const z of orden)
      if (zonas[z].length < cupos[z] && puesto <= parejas) zonas[z].push(puesto++);
  }
  return zonas;
}

// Método del círculo: cada pareja juega una vez por ronda como máximo.
function todosContraTodos(n: number): PartidoZona[] {
  const lista: (number | null)[] = Array.from({ length: n }, (_, i) => i + 1);
  if (n % 2 === 1) lista.push(null);
  const m = lista.length;
  const partidos: PartidoZona[] = [];
  for (let ronda = 1; ronda < m; ronda++) {
    for (let i = 0; i < m / 2; i++) {
      const a = lista[i];
      const b = lista[m - 1 - i];
      if (a !== null && b !== null) partidos.push({ ronda, a, b });
    }
    lista.splice(1, 0, lista.pop() as number | null);
  }
  return partidos;
}

export function partidosDeZona(tamano: number, unica: boolean): PartidoZona[] {
  if (unica) return todosContraTodos(tamano);
  if (tamano === 3) {
    return [
      { ronda: 1, a: 1, b: 3 },
      { ronda: 2, a: 2, b: 3 },
      { ronda: 3, a: 1, b: 2 },
    ];
  }
  return [
    { ronda: 1, a: 1, b: 4 },
    { ronda: 1, a: 2, b: 3 },
    { ronda: 2, a: { ganadorDe: 0 }, b: { ganadorDe: 1 } },
    { ronda: 2, a: { perdedorDe: 0 }, b: { perdedorDe: 1 } },
  ];
}

// Sortea los números, ordena por puntos (empate o sin puntos: sorteo) y reparte. Misma semilla,
// mismo resultado. Requiere 3 parejas o más.
export function armarZonas(parejas: readonly ParejaParaZona[], azar: Azar): Zona[] {
  if (parejas.length < 3) throw new RangeError('Una zona necesita al menos 3 parejas');
  const numeros = mezclar(
    parejas.map((_, i) => i + 1),
    azar,
  );
  const ordenadas: ParejaSorteada[] = parejas
    .map((p, i) => ({ ...p, sorteo: numeros[i] }))
    .sort((x, y) => y.puntos - x.puntos || x.sorteo - y.sorteo);
  const unica = parejas.length <= 5;
  return repartirEnZonas(parejas.length).map((puestos, i) => ({
    nombre: String.fromCharCode(65 + i),
    unica,
    parejas: puestos.map((p) => ordenadas[p - 1]),
    partidos: partidosDeZona(puestos.length, unica),
  }));
}

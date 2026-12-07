import { partidosDelTorneo } from './turnos';

// SDD 4.5. El que llama pasa los clasificados de cada puesto ya ordenados del mejor al peor
// (orden entre zonas de la 4.4) y todos los terceros: acá se toman los que entran.
export interface Clasificado {
  parejaId: string;
  zona: number;
  puesto: 1 | 2 | 3;
}

// Quién juega cada lado: una pareja (bye o primera ronda) o el ganador de otro partido (índice en partidos).
export type Lado = { parejaId: string } | { ganadorDe: number };

export interface PartidoDeLlave {
  ronda: number; // 1 es la primera; la última es la final
  a: Lado;
  b: Lado;
}

export interface Llave {
  puestos: Array<Clasificado | null>; // índice 0 = puesto 1; null = bye
  partidos: PartidoDeLlave[]; // por ronda y de arriba hacia abajo
}

export const tamanoDeLlave = (zonas: number): number => 2 ** Math.ceil(Math.log2(2 * zonas));

export const tercerosQueEntran = (zonas: number): number =>
  Math.min(tamanoDeLlave(zonas) - 2 * zonas, zonas);

// Fila de la tabla de la 4.5; null con zona única (3 a 5 parejas), que no tiene llave.
export function tablaDeLlave(parejas: number) {
  if (parejas < 6) return null;
  const zonas = Math.ceil(parejas / 4);
  const llave = tamanoDeLlave(zonas);
  const terceros = tercerosQueEntran(zonas);
  return {
    zonas,
    primerosYSegundos: 2 * zonas,
    terceros,
    byes: llave - 2 * zonas - terceros,
    llave,
    partidos: partidosDelTorneo(parejas),
  };
}

// Puestos de arriba hacia abajo; cada par consecutivo es un cruce (4: 1-4, 2-3; 8: 1-8, 4-5, 2-7, 3-6...).
export function ordenDePuestos(tamano: number): number[] {
  let orden = [1];
  while (orden.length < tamano) {
    const n = orden.length * 2;
    orden = orden.flatMap((p) => [p, n + 1 - p]);
  }
  return orden;
}

// Arma las rondas desde la primera fila de lados (null = bye: pasa directo, sin partido).
type Cruce<T> = { ronda: number; a: T | { ganadorDe: number }; b: T | { ganadorDe: number } };
function cruzar<T extends object>(primera: Array<T | null>): Cruce<T>[] {
  const partidos: Cruce<T>[] = [];
  let lados: Array<T | { ganadorDe: number } | null> = primera;
  for (let ronda = 1; lados.length > 1; ronda++) {
    const siguientes: typeof lados = [];
    for (let i = 0; i < lados.length; i += 2) {
      const [a, b] = [lados[i], lados[i + 1]];
      if (a && b) {
        partidos.push({ ronda, a, b });
        siguientes.push({ ganadorDe: partidos.length - 1 });
      } else siguientes.push(a ?? b);
    }
    lados = siguientes;
  }
  return partidos;
}

// Estructura de la llave al armar el fixture, cuando todavía no se sabe quién clasifica: los
// mismos partidos que dará armarLlave, con el puesto en lugar de la pareja (ocupados: 1 a 2Z + terceros).
export function esqueletoDeLlave(zonas: number): Cruce<{ puesto: number }>[] {
  const ocupados = 2 * zonas + tercerosQueEntran(zonas);
  return cruzar(
    ordenDePuestos(tamanoDeLlave(zonas)).map((p) => (p <= ocupados ? { puesto: p } : null)),
  );
}

export function armarLlave(clasificados: readonly Clasificado[]): Llave {
  const del = (puesto: number) => clasificados.filter((c) => c.puesto === puesto);
  const primeros = del(1);
  const z = primeros.length;
  const tamano = tamanoDeLlave(z);
  const orden = ordenDePuestos(tamano);
  const mitad = (p: number) => (orden.indexOf(p) < tamano / 2 ? 0 : 1);
  const puestos: Array<Clasificado | null> = Array(tamano).fill(null);
  const libre = (p: number) => puestos[p - 1] === null;

  primeros.forEach((c, i) => (puestos[i] = c));

  const mitadDelPrimero = new Map(primeros.map((c, i) => [c.zona, mitad(i + 1)]));
  for (const c of del(2)) {
    const p = orden
      .filter(libre)
      .sort((x, y) => x - y)
      .find((x) => mitad(x) !== mitadDelPrimero.get(c.zona));
    if (p === undefined) throw new Error(`No hay puesto para el 2do de la zona ${c.zona}`);
    puestos[p - 1] = c;
  }

  // Cada tercero toma el primer puesto sin cruce con su zona, si los que siguen también se ubican.
  const terceros = del(3).slice(0, tercerosQueEntran(z));
  const desde = 2 * z + 1;
  const hasta = 2 * z + terceros.length;
  const ubicar = (i: number): boolean => {
    if (i === terceros.length) return true;
    for (let p = desde; p <= hasta; p++) {
      if (!libre(p) || puestos[tamano - p]?.zona === terceros[i].zona) continue;
      puestos[p - 1] = terceros[i];
      if (ubicar(i + 1)) return true;
      puestos[p - 1] = null;
    }
    return false;
  };
  if (!ubicar(0)) throw new Error('No se puede ubicar a los terceros sin cruces de la misma zona');

  const partidos = cruzar(
    orden.map((p): Lado | null => {
      const c = puestos[p - 1];
      return c && { parejaId: c.parejaId };
    }),
  );
  return { puestos, partidos };
}

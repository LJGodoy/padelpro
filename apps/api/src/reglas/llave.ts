import { partidosDelTorneo } from './turnos';

// SDD 4.5. zona es el índice de la zona (A = 0). El puesto de los 1ros y 2dos sale de su zona; los
// terceros llegan ya ordenados del mejor al peor (orden entre zonas de la 4.4) y acá se toman los que entran.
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

// Mitad de la llave (0 arriba, 1 abajo) de cada puesto.
const mitades = (tamano: number) => {
  const orden = ordenDePuestos(tamano);
  return (p: number) => (orden.indexOf(p) < tamano / 2 ? 0 : 1);
};

// Puesto fijo del 2do de cada zona (índice = zona). Por orden de zona, cada uno toma el primer puesto
// libre de Z+1 a 2Z en la mitad opuesta a la de su 1ro: así nunca cruza con su zona en la primera ronda.
export function puestosDeSegundos(zonas: number): number[] {
  const mitad = mitades(tamanoDeLlave(zonas));
  const tomados = new Set<number>();
  return Array.from({ length: zonas }, (_, zona) => {
    let p = zonas + 1;
    while (tomados.has(p) || mitad(p) === mitad(zona + 1)) p++;
    if (p > 2 * zonas) throw new Error(`No hay puesto para el 2do de la zona ${zona}`);
    tomados.add(p);
    return p;
  });
}

// De dónde sale cada puesto: el 1ro o el 2do de una zona, o el n-ésimo lugar de los terceros (desde 1).
export type OrigenDePuesto = { zona: number; puesto: 1 | 2 } | { tercero: number };
export function origenDePuesto(puesto: number, zonas: number): OrigenDePuesto {
  if (puesto <= zonas) return { zona: puesto - 1, puesto: 1 };
  if (puesto <= 2 * zonas) return { zona: puestosDeSegundos(zonas).indexOf(puesto), puesto: 2 };
  return { tercero: puesto - 2 * zonas };
}

// Puesto de cada clasificado (índice 0 = puesto 1; null = bye o todavía sin saber). Se puede llamar
// con los 1ros y 2dos de las zonas ya terminadas; los terceros, solo con todas las zonas terminadas.
export function ubicarClasificados(
  zonas: number,
  clasificados: readonly Clasificado[],
): Array<Clasificado | null> {
  const tamano = tamanoDeLlave(zonas);
  const puestos: Array<Clasificado | null> = Array(tamano).fill(null);
  const segundos = puestosDeSegundos(zonas);
  for (const c of clasificados) {
    if (c.puesto === 1) puestos[c.zona] = c;
    if (c.puesto === 2) puestos[segundos[c.zona] - 1] = c;
  }

  // Cada tercero toma el primer puesto sin cruce con su zona, si los que siguen también se ubican.
  // Su rival es siempre un 1ro o un 2do (o un bye): la zona del puesto se sabe aunque falte la pareja.
  const zonaDe = (p: number) => {
    const o = p <= 2 * zonas ? origenDePuesto(p, zonas) : null;
    return o && 'zona' in o ? o.zona : null;
  };
  const terceros = clasificados.filter((c) => c.puesto === 3).slice(0, tercerosQueEntran(zonas));
  const desde = 2 * zonas + 1;
  const hasta = 2 * zonas + terceros.length;
  const ubicar = (i: number): boolean => {
    if (i === terceros.length) return true;
    for (let p = desde; p <= hasta; p++) {
      if (puestos[p - 1] !== null || zonaDe(tamano + 1 - p) === terceros[i].zona) continue;
      puestos[p - 1] = terceros[i];
      if (ubicar(i + 1)) return true;
      puestos[p - 1] = null;
    }
    return false;
  };
  if (!ubicar(0)) throw new Error('No se puede ubicar a los terceros sin cruces de la misma zona');
  return puestos;
}

// La llave completa, con todas las zonas terminadas.
export function armarLlave(clasificados: readonly Clasificado[]): Llave {
  const zonas = clasificados.filter((c) => c.puesto === 1).length;
  const puestos = ubicarClasificados(zonas, clasificados);
  const partidos = cruzar(
    ordenDePuestos(tamanoDeLlave(zonas)).map((p): Lado | null => {
      const c = puestos[p - 1];
      return c && { parejaId: c.parejaId };
    }),
  );
  return { puestos, partidos };
}

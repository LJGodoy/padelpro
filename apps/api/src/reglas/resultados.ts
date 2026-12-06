// SDD 4.3. Los games van desde el punto de vista de A (primera pareja del partido).
export type SetJugado = readonly [number, number];
export type Lado = 'A' | 'B';

export interface ResultadoPartido {
  tipo: 'NORMAL' | 'WO' | 'ABANDONO';
  ganador: Lado;
  sets: SetJugado[];
  setsA: number;
  setsB: number;
  gamesA: number;
  gamesB: number;
}

// 6-0 a 6-4, 7-5 y 7-6, en cualquier sentido.
export function setValido([a, b]: SetJugado): boolean {
  const [may, men] = a > b ? [a, b] : [b, a];
  if (!Number.isInteger(a) || !Number.isInteger(b)) return false;
  return (may === 6 && men >= 0 && men <= 4) || (may === 7 && (men === 5 || men === 6));
}

function resumen(tipo: ResultadoPartido['tipo'], sets: SetJugado[]): ResultadoPartido {
  const setsA = sets.filter(([a, b]) => a > b).length;
  const setsB = sets.length - setsA;
  return {
    tipo,
    ganador: setsA > setsB ? 'A' : 'B',
    sets,
    setsA,
    setsB,
    gamesA: sets.reduce((t, s) => t + s[0], 0),
    gamesB: sets.reduce((t, s) => t + s[1], 0),
  };
}

// Gana quien llega a 2 sets y no se aceptan sets de más. Devuelve null si no es válido.
export function resultadoDeSets(sets: readonly SetJugado[]): ResultadoPartido | null {
  if (sets.length < 2 || sets.length > 3 || !sets.every(setValido)) return null;
  let a = 0;
  let b = 0;
  for (let i = 0; i < sets.length; i++) {
    if (a === 2 || b === 2) return null; // set de más
    if (sets[i][0] > sets[i][1]) a++;
    else b++;
  }
  return a === 2 || b === 2 ? resumen('NORMAL', [...sets]) : null;
}

export function resultadoWO(ganador: Lado): ResultadoPartido {
  const set: SetJugado = ganador === 'A' ? [6, 0] : [0, 6];
  return resumen('WO', [set, set]);
}

// setsJugados: sets terminados; enCurso: games del set interrumpido. Gana el rival de quien abandona.
// Devuelve null si los datos no son posibles.
export function resultadoAbandono(
  setsJugados: readonly SetJugado[],
  enCurso: SetJugado,
  abandona: Lado,
): ResultadoPartido | null {
  const [propio, rival] = abandona === 'A' ? [enCurso[0], enCurso[1]] : [enCurso[1], enCurso[0]];
  const alto = Math.max(propio, rival);
  const enCursoValido =
    Number.isInteger(propio) &&
    Number.isInteger(rival) &&
    propio >= 0 &&
    rival >= 0 &&
    alto <= 6 &&
    !(alto === 6 && Math.min(propio, rival) <= 4);
  if (!enCursoValido || setsJugados.length > 2 || !setsJugados.every(setValido)) return null;
  const delRival = setsJugados.filter((s) => (s[0] > s[1] ? 'A' : 'B') !== abandona).length;
  if (delRival >= 2 || setsJugados.length - delRival >= 2) return null; // el partido ya estaba definido

  const gRival = propio >= 5 ? 7 : 6;
  const cortado: SetJugado = abandona === 'A' ? [propio, gRival] : [gRival, propio];
  const sets: SetJugado[] = [...setsJugados, cortado];
  for (let ganados = delRival + 1; ganados < 2; ganados++) {
    sets.push(abandona === 'A' ? [0, 6] : [6, 0]);
  }
  return resumen('ABANDONO', sets);
}

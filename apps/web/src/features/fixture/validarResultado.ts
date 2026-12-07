import type { Partido, ResultadoEntrada } from './api';

export type Tipo = ResultadoEntrada['tipo'];
/** Un set como lo escribe el usuario: games de la pareja 1 y de la pareja 2. */
export type SetTexto = [string, string];

// SDD 4.3: set válido 6-0 a 6-4, 7-5 o 7-6.
const esSetValido = (a: number, b: number) => {
  const [g, p] = a > b ? [a, b] : [b, a];
  return (g === 6 && p <= 4) || (g === 7 && (p === 5 || p === 6));
};
const entero = (t: string) => (/^\d{1,2}$/.test(t.trim()) ? Number(t) : null);
const ganaSet = (s: { games1: number; games2: number }): 1 | 2 => (s.games1 > s.games2 ? 1 : 2);
const MENSAJE_SET = 'no es un resultado válido (6-0 a 6-4, 7-5 o 7-6).';

/** Sets de pareja 1 y 2 que ya ganó cada una. */
const ganados = (sets: { games1: number; games2: number }[]) => [
  sets.filter((s) => ganaSet(s) === 1).length,
  sets.filter((s) => ganaSet(s) === 2).length,
];

/** ¿Hace falta el tercer set? Solo si los dos primeros están válidos y cada pareja ganó uno. */
export function hayTercerSet(sets: SetTexto[]) {
  const [a, b] = sets.slice(0, 2).map(([x, y]) => [entero(x), entero(y)]);
  if (!a || !b || a.some((n) => n === null) || b.some((n) => n === null)) return false;
  const [s1, s2] = [
    { games1: a[0]!, games2: a[1]! },
    { games1: b[0]!, games2: b[1]! },
  ];
  return (
    esSetValido(s1.games1, s1.games2) &&
    esSetValido(s2.games1, s2.games2) &&
    ganaSet(s1) !== ganaSet(s2)
  );
}

/** Lo que el usuario cargó a lo que pide la API, o el primer mensaje de error. */
export function armarResultado(
  tipo: Tipo,
  sets: SetTexto[],
  quien: 0 | 1 | 2,
): { entrada: ResultadoEntrada } | { error: string } {
  if (tipo === 'WO') {
    return quien
      ? { entrada: { tipo, ganador: quien === 1 ? 2 : 1 } }
      : { error: 'Elegí qué pareja no se presentó.' };
  }
  if (tipo === 'ABANDONO' && !quien) return { error: 'Elegí qué pareja abandonó.' };

  // Los sets se cargan en orden: la primera fila vacía corta, y después no puede haber nada.
  const vacias = sets.map(([a, b]) => !a.trim() && !b.trim());
  const cargados = vacias.indexOf(true) === -1 ? sets.length : vacias.indexOf(true);
  if (vacias.slice(cargados).some((v) => !v))
    return { error: 'Cargá los sets en orden, sin dejar uno vacío.' };
  if (cargados === 0) return { error: 'Cargá los games de cada set.' };

  const hechos: { games1: number; games2: number }[] = [];
  for (let i = 0; i < cargados; i++) {
    if (ganados(hechos).includes(2))
      return { error: `El partido ya terminó antes del set ${i + 1}: sacalo.` };
    const [games1, games2] = [entero(sets[i]![0]), entero(sets[i]![1])];
    if (games1 === null || games2 === null)
      return { error: `Set ${i + 1}: completá los dos games con números.` };
    const enCurso = tipo === 'ABANDONO' && i === cargados - 1;
    if (enCurso) {
      if (games1 > 6 || games2 > 6)
        return { error: `Set ${i + 1}: en el set en juego los games van de 0 a 6.` };
      if (esSetValido(games1, games2))
        return {
          error: `Set ${i + 1}: ya está terminado. Cargalo completo y agregá el set en juego.`,
        };
    } else if (!esSetValido(games1, games2)) {
      return { error: `Set ${i + 1}: ${MENSAJE_SET}` };
    }
    hechos.push({ games1, games2 });
  }
  if (tipo === 'NORMAL' && !ganados(hechos).includes(2)) {
    return { error: `Falta el set ${hechos.length + 1}: gana quien llega a 2 sets.` };
  }
  return tipo === 'NORMAL'
    ? { entrada: { tipo, sets: hechos } }
    : { entrada: { tipo, ganador: quien === 1 ? 2 : 1, sets: hechos } };
}

/** Valores iniciales del formulario al corregir un resultado. */
export function inicialDe(partido: Partido): { tipo: Tipo; sets: SetTexto[]; quien: 0 | 1 | 2 } {
  const sets: SetTexto[] = [0, 1, 2].map((i) => {
    const s = partido.resultado === 'NORMAL' ? partido.sets[i] : undefined;
    return s ? [String(s.games1), String(s.games2)] : ['', ''];
  });
  const quien =
    partido.resultado && partido.resultado !== 'NORMAL' && partido.ganador
      ? ((partido.ganador === 1 ? 2 : 1) as 1 | 2)
      : 0;
  return { tipo: partido.resultado ?? 'NORMAL', sets, quien };
}

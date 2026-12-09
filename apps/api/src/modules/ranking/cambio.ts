import type { CambioCategoriaRanking } from '@padelpro/shared';

export interface CambioRegistrado {
  categoriaAnterior: number;
  cambiadaEn: Date;
}

// La categoría en el instante desde: la anterior del primer cambio posterior, o la actual si no
// hubo ninguno después. 1 es la más alta, así que bajar el número es ascender.
export function cambioEnRanking(
  actual: number,
  historial: CambioRegistrado[],
  desde: Date,
): CambioCategoriaRanking | null {
  const siguiente = historial
    .filter((c) => c.cambiadaEn > desde)
    .reduce<CambioRegistrado | null>((a, c) => (!a || c.cambiadaEn < a.cambiadaEn ? c : a), null);
  const entonces = siguiente?.categoriaAnterior ?? actual;
  if (actual === entonces) return null;
  return { sentido: actual < entonces ? 'ASCENDIDO' : 'DESCENDIDO', categoria: actual };
}

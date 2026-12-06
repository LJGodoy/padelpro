import type { Sexo, TipoTorneo } from '@padelpro/shared';

export interface JugadorParaElegir {
  sexo: Sexo;
  categoria: number; // 1 es la más alta y 8 la más baja (RN-01)
}

export interface CircuitoParaElegir {
  tipoCategoria: 'PURA' | 'SUMA'; // RN-02
  valorCategoria: number;
}

export type ReglaIncumplida = 'RN-03' | 'RN-05' | 'RN-09' | 'RN-10' | 'RN-13';

// jugador: índice del que no cumple, cuando la regla es de uno solo.
export interface Incumplimiento {
  regla: ReglaIncumplida;
  jugador?: 0 | 1;
}

// SDD 4.1. Devuelve null si la pareja puede jugar.
export function incumplimiento(
  circuito: CircuitoParaElegir,
  tipo: TipoTorneo,
  pareja: readonly [JugadorParaElegir, JugadorParaElegir],
): Incumplimiento | null {
  const hombre = pareja.findIndex((j) => j.sexo === 'MASCULINO');
  if (tipo === 'FEMENINO' && hombre >= 0) return { regla: 'RN-13', jugador: hombre as 0 | 1 };
  if (tipo === 'MIXTO' && pareja[0].sexo === pareja[1].sexo) return { regla: 'RN-10' };

  const valor = circuito.valorCategoria;
  // RN-03 y RN-06: en suma cuentan las categorías reales, sin hándicap.
  if (circuito.tipoCategoria === 'SUMA') {
    return pareja[0].categoria + pareja[1].categoria >= valor ? null : { regla: 'RN-03' };
  }

  // RN-05: en un torneo masculino a las mujeres se les suman 2. RN-10: en el mixto no.
  const conHandicap = (j: JugadorParaElegir): number =>
    j.categoria + (tipo === 'MASCULINO' && j.sexo === 'FEMENINO' ? 2 : 0);
  const fuera = pareja.findIndex((j) => conHandicap(j) < valor);
  if (fuera < 0) return null;
  const mujer = pareja[fuera].sexo === 'FEMENINO';
  const regla =
    mujer && tipo === 'MASCULINO' ? 'RN-05' : mujer && tipo === 'MIXTO' ? 'RN-10' : 'RN-09';
  return { regla, jugador: fuera as 0 | 1 };
}

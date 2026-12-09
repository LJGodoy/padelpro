import { z } from 'zod';

// Ranking anual de un circuito (RN-07). Un circuito es de un solo tipo, así que tiene un solo
// ranking por año. Lo usan GET /circuitos/{id}/ranking (dueño) y GET /publico/circuitos/{slug}/ranking.

// Sin anio, el año en curso en Argentina.
export const rankingFiltroSchema = z.object({
  anio: z.coerce.number().int().min(2026).optional(),
});
export type RankingFiltro = z.infer<typeof rankingFiltroSchema>;

export const instancias = [
  'CAMPEON',
  'FINALISTA',
  'SEMIFINAL',
  'CUARTOS',
  'OCTAVOS',
  'DIECISEISAVOS',
  'ZONA',
] as const;
export type Instancia = (typeof instancias)[number];

/**
 * Si la categoría del jugador cambió en el año: se compara la que tenía al terminar su primer
 * torneo del año en el circuito con la de hoy. Las categorías van de 1 (1ra, la más alta) a 8
 * (8va), así que un número menor es un ascenso.
 */
export const cambioEnRankingSchema = z.object({
  sentido: z.enum(['ASCENDIDO', 'DESCENDIDO']),
  categoria: z.number().int(),
});
export type CambioCategoriaRanking = z.infer<typeof cambioEnRankingSchema>;

// Los empatados en todo comparten el puesto. Nunca DNI ni teléfono (RNF-04).
export const filaRankingSchema = z.object({
  jugadorId: z.string().uuid(),
  puesto: z.number().int(),
  nombre: z.string(),
  apellido: z.string(),
  puntos: z.number().int(),
  titulos: z.number().int(),
  finales: z.number().int(),
  cambio: cambioEnRankingSchema.nullable(),
});
export type FilaRanking = z.infer<typeof filaRankingSchema>;

export const rankingSchema = z.object({
  anio: z.number().int(),
  /** Los años con puntos, del más nuevo al más viejo. */
  anios: z.array(z.number().int()),
  filas: z.array(filaRankingSchema),
});
export type Ranking = z.infer<typeof rankingSchema>;

// GET .../ranking/{jugadorId}?anio=: los torneos del año en ese circuito donde sumó puntos.
export const torneosDelJugadorSchema = z.object({
  anio: z.number().int(),
  nombre: z.string(),
  apellido: z.string(),
  puntos: z.number().int(),
  torneos: z.array(
    z.object({
      nombre: z.string(),
      /** El código público del torneo (los finalizados siempre tienen). */
      codigo: z.string().nullable(),
      finalizadoEn: z.string(),
      instancia: z.enum(instancias),
      puntos: z.number().int(),
    }),
  ),
});
export type TorneosDelJugador = z.infer<typeof torneosDelJugadorSchema>;

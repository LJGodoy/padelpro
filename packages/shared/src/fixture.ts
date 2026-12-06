import { z } from 'zod';
import { avisoSchema } from './torneos';

// Respuestas de /torneos/{id}/fixture y /partidos/{id} (docs/openapi.yaml). Sin datos personales.
export const rondasLlave = ['DIECISEISAVOS', 'OCTAVOS', 'CUARTOS', 'SEMIFINAL', 'FINAL'] as const;
export type RondaLlave = (typeof rondasLlave)[number];

export const parejaPublicaSchema = z.object({
  id: z.string().uuid(),
  jugadores: z.array(z.object({ nombre: z.string(), apellido: z.string() })),
});
export type ParejaPublica = z.infer<typeof parejaPublicaSchema>;

export const partidoSchema = z.object({
  id: z.string().uuid(),
  numero: z.number().int(),
  zona: z.string().nullable(),
  ronda: z.enum(rondasLlave).nullable(),
  pareja1: parejaPublicaSchema.nullable(),
  pareja2: parejaPublicaSchema.nullable(),
  // De dónde sale un lugar todavía vacío: "1ro de zona (puesto 2)", "Ganador del partido 12".
  origen1: z.string().nullable(),
  origen2: z.string().nullable(),
  complejo: z.string().nullable(),
  cancha: z.string().nullable(),
  canchaId: z.string().uuid().nullable(),
  inicio: z.string().nullable(),
  resultado: z.enum(['NORMAL', 'WO', 'ABANDONO']).nullable(),
  ganador: z.number().int().nullable(),
  sets: z.array(z.object({ games1: z.number().int(), games2: z.number().int() })),
});
export type Partido = z.infer<typeof partidoSchema>;

export const posicionSchema = z.object({
  puesto: z.number().int(),
  pareja: parejaPublicaSchema,
  puntos: z.number().int(),
  diferenciaSets: z.number().int(),
  diferenciaGames: z.number().int(),
  gamesAFavor: z.number().int(),
  clasifica: z.boolean().nullable(),
});
export type Posicion = z.infer<typeof posicionSchema>;

const torneoNombreSchema = z.object({ id: z.string().uuid(), nombre: z.string() });

export const fixtureSchema = z.object({
  zonas: z.array(z.object({ letra: z.string(), posiciones: z.array(posicionSchema) })),
  partidos: z.array(partidoSchema),
  avisos: z.array(avisoSchema),
  // Cambiaron las parejas confirmadas después de armarlo: hay que volver a armarlo para iniciar.
  desactualizado: z.boolean(),
  // GET: a quiénes les cambiarían los horarios al volver a armar. POST: a quiénes les cambiaron.
  torneosAfectados: z.array(torneoNombreSchema),
  // Canchas del torneo, para mover partidos.
  canchas: z.array(z.object({ id: z.string().uuid(), nombre: z.string(), complejo: z.string() })),
});
export type Fixture = z.infer<typeof fixtureSchema>;

export const intercambioSchema = z
  .object({ pareja1Id: z.string().uuid(), pareja2Id: z.string().uuid() })
  .refine((d) => d.pareja1Id !== d.pareja2Id, {
    path: ['pareja2Id'],
    message: 'Elegí dos parejas distintas.',
  });
export type Intercambio = z.infer<typeof intercambioSchema>;

export const moverPartidoSchema = z
  .object({
    canchaId: z.string().uuid().optional(),
    inicio: z
      .string()
      .datetime({ offset: true, message: 'Ingresá una fecha y hora válidas.' })
      .optional(),
  })
  .refine((d) => d.canchaId !== undefined || d.inicio !== undefined, {
    path: ['canchaId'],
    message: 'Indicá la cancha o el horario.',
  });
export type MoverPartido = z.infer<typeof moverPartidoSchema>;

export const partidoMovidoSchema = z.object({
  partido: partidoSchema,
  avisos: z.array(avisoSchema),
});
export type PartidoMovido = z.infer<typeof partidoMovidoSchema>;

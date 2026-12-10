import { z } from 'zod';
import { avisoSchema, estadosTorneo } from './torneos';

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
  // De dónde sale un lugar todavía vacío: "1ro de zona A", "Mejor 3ro (1)", "Ganador del partido 12".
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

// PUT /partidos/{id}/resultado (RF-25, SDD 4.3). Los games van desde la pareja 1. Normal: todos los
// sets. W.O.: solo ganador, la pareja que se presentó. Abandono: ganador (la que no abandonó) y los
// sets jugados, con el que estaba en curso al final.
const setEntrada = z.object({
  games1: z.number().int().min(0).max(7),
  games2: z.number().int().min(0).max(7),
});
export const resultadoEntradaSchema = z
  .object({
    tipo: z.enum(['NORMAL', 'WO', 'ABANDONO']),
    ganador: z.union([z.literal(1), z.literal(2)]).optional(),
    sets: z.array(setEntrada).max(3).optional(),
    confirmarBorrado: z.boolean().default(false),
  })
  .refine((d) => d.tipo === 'NORMAL' || d.ganador !== undefined, {
    path: ['ganador'],
    message: 'Indicá qué pareja gana.',
  });
export type ResultadoEntrada = z.input<typeof resultadoEntradaSchema>;

// GET /agenda (RF-38): el día va de 6:00 a 6:00 en hora argentina.
export const agendaFiltroSchema = z.object({
  complejoId: z.string().uuid(),
  fecha: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Ingresá una fecha válida.')
    .refine((f) => !Number.isNaN(Date.parse(f)), 'Ingresá una fecha válida.'),
});
export type AgendaFiltro = z.infer<typeof agendaFiltroSchema>;

export const partidoAgendaSchema = z.object({
  torneo: z.object({ id: z.string().uuid(), nombre: z.string(), estado: z.enum(estadosTorneo) }),
  partido: partidoSchema,
});
export type PartidoAgenda = z.infer<typeof partidoAgendaSchema>;

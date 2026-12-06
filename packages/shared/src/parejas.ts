import { z } from 'zod';
import { sexos } from './inscripcion';

// Respuestas de GET /torneos/{id}/parejas y PUT /parejas/{id}/confirmacion (docs/openapi.yaml).
export const estadosPareja = ['ANOTADA', 'CONFIRMADA', 'RETIRADA', 'ANULADA'] as const;
export type EstadoPareja = (typeof estadosPareja)[number];

export const jugadorSchema = z.object({
  id: z.string().uuid(),
  nombre: z.string(),
  apellido: z.string(),
  dni: z.string(),
  sexo: z.enum(sexos),
  categoria: z.number().int(),
  telefono: z.string(),
});
export type Jugador = z.infer<typeof jugadorSchema>;

export const parejaSchema = z.object({
  id: z.string().uuid(),
  estado: z.enum(estadosPareja),
  origen: z.enum(['LINK', 'MANUAL']),
  inscriptaEn: z.string(),
  jugadores: z.array(z.object({ jugador: jugadorSchema, pago: z.boolean() })).length(2),
});
export type Pareja = z.infer<typeof parejaSchema>;

export const confirmacionSchema = z.object({ confirmada: z.boolean() });
export type Confirmacion = z.infer<typeof confirmacionSchema>;

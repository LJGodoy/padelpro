import { z } from 'zod';
import { jugadorSoyNuevoSchema, sexos } from './inscripcion';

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
  // Ya tiene algún resultado cargado: no se puede reemplazar (CU-10). La API siempre lo manda.
  jugo: z.boolean().default(false),
});
export type Pareja = z.infer<typeof parejaSchema>;

export const confirmacionSchema = z.object({ confirmada: z.boolean() });
export type Confirmacion = z.infer<typeof confirmacionSchema>;

// POST /torneos/{id}/parejas (RF-17): cada jugador es uno del listado (jugadorId) o uno nuevo.
export const jugadorManualSchema = z.union([
  z.object({ jugadorId: z.string().uuid() }),
  jugadorSoyNuevoSchema.omit({ tipo: true }),
]);
export type JugadorManual = z.infer<typeof jugadorManualSchema>;

const clave = (j: JugadorManual): string => ('jugadorId' in j ? j.jugadorId : j.dni);
export const parejaManualSchema = z.object({
  jugadores: z
    .array(jugadorManualSchema)
    .length(2, 'La pareja tiene que tener dos jugadores.')
    .refine((j) => j.length !== 2 || clave(j[0]) !== clave(j[1]), {
      path: [1],
      message: 'Los dos jugadores no pueden ser la misma persona.',
    }),
});
export type ParejaManual = z.infer<typeof parejaManualSchema>;

export const pagoSchema = z.object({ pago: z.boolean() });
export type Pago = z.infer<typeof pagoSchema>;

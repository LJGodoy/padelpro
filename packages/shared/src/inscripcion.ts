import { z } from 'zod';
import { estadosTorneo, tiposTorneo } from './torneos';
import { fixtureSchema } from './fixture';

// Pedidos y respuestas de /publico (docs/openapi.yaml). Los usan la API y
// el formulario de inscripción de la web.
export const sexos = ['FEMENINO', 'MASCULINO'] as const;
export type Sexo = (typeof sexos)[number];

export const dniSchema = z
  .string({ required_error: 'Es obligatorio.' })
  .trim()
  .regex(/^[0-9]{6,9}$/, 'Ingresá el DNI sin puntos: de 6 a 9 números.');

export const buscarJugadorSchema = z.object({ dni: dniSchema });
export type BuscarJugador = z.infer<typeof buscarJugadorSchema>;

// RF-12: nunca el apellido completo.
export const jugadorEncontradoSchema = z.object({
  nombre: z.string(),
  inicialApellido: z.string().max(1),
});
export type JugadorEncontrado = z.infer<typeof jugadorEncontradoSchema>;

export const jugadorYaJugueSchema = z.object({ tipo: z.literal('YA_JUGUE'), dni: dniSchema });
export type JugadorYaJugue = z.infer<typeof jugadorYaJugueSchema>;

// RF-13: los seis campos, todos obligatorios. RN-01: 1 es 1ra y 8 es 8va.
export const jugadorSoyNuevoSchema = z.object({
  tipo: z.literal('SOY_NUEVO'),
  nombre: z.string().trim().min(1).max(100),
  apellido: z.string().trim().min(1).max(100),
  dni: dniSchema,
  sexo: z.enum(sexos, { errorMap: () => ({ message: 'Elegí femenino o masculino.' }) }),
  categoria: z.coerce
    .number({ invalid_type_error: 'Elegí una categoría.' })
    .int('Elegí una categoría.')
    .min(1, 'Elegí una categoría de 1ra a 8va.')
    .max(8, 'Elegí una categoría de 1ra a 8va.'),
  telefono: z.string().trim().min(1).max(30),
});
export type JugadorSoyNuevo = z.infer<typeof jugadorSoyNuevoSchema>;

export const jugadorInscripcionSchema = z.discriminatedUnion('tipo', [
  jugadorYaJugueSchema,
  jugadorSoyNuevoSchema,
]);
export type JugadorInscripcion = z.infer<typeof jugadorInscripcionSchema>;

// RF-10: exactamente dos jugadores, y no el mismo dos veces.
export const inscripcionEntradaSchema = z.object({
  jugadores: z
    .array(jugadorInscripcionSchema)
    .length(2, 'La pareja tiene que tener dos jugadores.')
    .refine((j) => j.length !== 2 || j[0].dni !== j[1].dni, {
      path: [1, 'dni'],
      message: 'Los dos jugadores no pueden tener el mismo DNI.',
    }),
});
export type InscripcionEntrada = z.infer<typeof inscripcionEntradaSchema>;

// listaDeEspera: el cupo ya estaba completo al anotarse (RF-30); la pantalla lo avisa.
export const inscripcionRespuestaSchema = z.object({
  parejaId: z.string().uuid(),
  listaDeEspera: z.boolean(),
});
export type InscripcionRespuesta = z.infer<typeof inscripcionRespuestaSchema>;

const lugar = z.object({ nombre: z.string(), direccion: z.string() });

// Sin datos personales de los inscriptos (EC-44).
export const torneoPublicoSchema = z.object({
  nombre: z.string(),
  tipo: z.enum(tiposTorneo),
  estado: z.enum(estadosTorneo),
  circuito: z.object({
    nombre: z.string(),
    slug: z.string(),
    tipoCategoria: z.enum(['PURA', 'SUMA']),
    valorCategoria: z.number().int(),
  }),
  complejo: lugar, // sede principal
  otrosComplejos: z.array(lugar),
  inscripcionCierraEn: z.string(),
  cupoParejas: z.number().int(),
  parejasConfirmadas: z.number().int(),
  bannerId: z.string().uuid().nullable(),
  jornadas: z.array(z.object({ inicio: z.string(), fin: z.string() })),
  // Desde que el torneo está en juego (P-12). Avisos, canchas y torneosAfectados van vacíos.
  fixture: fixtureSchema.nullable(),
});
export type TorneoPublico = z.infer<typeof torneoPublicoSchema>;

// GET /publico/circuitos/{slug}: sin los torneos en borrador.
export const circuitoPublicoSchema = z.object({
  nombre: z.string(),
  tipoCategoria: z.enum(['PURA', 'SUMA']),
  valorCategoria: z.number().int(),
  aniosRanking: z.array(z.number().int()),
  torneos: z.array(
    z.object({
      codigo: z.string(),
      nombre: z.string(),
      tipo: z.enum(tiposTorneo),
      estado: z.enum(estadosTorneo),
    }),
  ),
});
export type CircuitoPublico = z.infer<typeof circuitoPublicoSchema>;

// GET /publico/circuitos/{slug}/ranking. Sin anio, el año en curso.
export const rankingFiltroSchema = z.object({
  tipo: z.enum(tiposTorneo),
  anio: z.coerce.number().int().min(2026).optional(),
});
export type RankingFiltro = z.infer<typeof rankingFiltroSchema>;

// Los empatados en todo comparten el puesto (RN-07).
export const filaRankingSchema = z.object({
  puesto: z.number().int(),
  nombre: z.string(),
  apellido: z.string(),
  puntos: z.number().int(),
  titulos: z.number().int(),
  finales: z.number().int(),
});
export type FilaRanking = z.infer<typeof filaRankingSchema>;

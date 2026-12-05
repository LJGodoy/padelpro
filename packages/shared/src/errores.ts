import { z } from 'zod';

// Codigos y estados HTTP de docs/api.md seccion 3. Una sola tabla para la API y las pantallas.
export const estadoHttpPorCodigo = {
  VALIDACION: 400,
  NO_AUTENTICADO: 401,
  CREDENCIALES_INVALIDAS: 401,
  SIN_PERMISO: 403,
  CUENTA_SUSPENDIDA: 403,
  NO_ENCONTRADO: 404,
  EMAIL_EN_USO: 409,
  ESTADO_INVALIDO: 409,
  INSCRIPCION_CERRADA: 409,
  DNI_EN_LISTADO: 409,
  JUGADOR_YA_INSCRIPTO: 409,
  NO_CUMPLE_REGLAS: 409,
  CUPO_COMPLETO: 409,
  FALTAN_PAREJAS: 409,
  INSCRIPCIONES_ABIERTAS: 409,
  RESULTADOS_AFECTADOS: 409,
  ENLACE_VENCIDO: 410,
  DEMASIADAS_PETICIONES: 429,
  ERROR_INTERNO: 500,
} as const;

export type CodigoError = keyof typeof estadoHttpPorCodigo;

export const respuestaErrorSchema = z.object({
  error: z.object({
    code: z.enum(Object.keys(estadoHttpPorCodigo) as [CodigoError, ...CodigoError[]]),
    message: z.string(),
    details: z.array(z.object({ field: z.string(), message: z.string() })),
  }),
});
export type RespuestaError = z.infer<typeof respuestaErrorSchema>;
export type DetalleError = RespuestaError['error']['details'][number];

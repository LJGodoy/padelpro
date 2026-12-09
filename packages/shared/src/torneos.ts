import { z } from 'zod';

// Pedidos y respuestas de /torneos (docs/openapi.yaml). Los usan la API y la web.
export const tiposTorneo = ['FEMENINO', 'MASCULINO', 'MIXTO'] as const; // RN-04
export const estadosTorneo = [
  'BORRADOR',
  'INSCRIPCION_ABIERTA',
  'INSCRIPCION_CERRADA',
  'EN_JUEGO',
  'FINALIZADO',
  'CANCELADO',
] as const;
export type TipoTorneo = (typeof tiposTorneo)[number];
export type EstadoTorneo = (typeof estadosTorneo)[number];

// Cada partido dura 90 minutos (RF-24): una jornada tiene que tener lugar para al menos uno.
export const MINUTOS_POR_PARTIDO = 90;

// ADR-16: el navegador achica el banner a estos límites antes de subirlo; la API rechaza el resto.
export const BANNER_BYTES_MAXIMO = 512_000;
export const BANNER_ANCHO_MAXIMO = 1080;

// Con zona horaria, por ejemplo 2026-12-12T19:00:00-03:00 (docs/api.md seccion 1).
const fechaHora = z
  .string()
  .datetime({ offset: true, message: 'Ingresá una fecha y hora válidas.' });

export const jornadaSchema = z
  .object({ inicio: fechaHora, fin: fechaHora })
  .refine(
    ({ inicio, fin }) => Date.parse(fin) - Date.parse(inicio) >= MINUTOS_POR_PARTIDO * 60_000,
    { path: ['fin'], message: 'La franja tiene que durar al menos 90 minutos.' },
  );
export type Jornada = z.infer<typeof jornadaSchema>;

const jornadas = z
  .array(jornadaSchema)
  .min(1)
  .superRefine((lista, ctx) => {
    const vistas = new Set<number>();
    lista.forEach(({ inicio }, i) => {
      const t = Date.parse(inicio);
      if (vistas.has(t)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [i, 'inicio'],
          message: 'Ya hay otra jornada que empieza a esa hora.',
        });
      }
      vistas.add(t);
    });
  });

const canchaIds = z
  .array(z.string().uuid())
  .min(1)
  .refine((ids) => new Set(ids).size === ids.length, { message: 'Hay canchas repetidas.' });

const campos = z.object({
  circuitoId: z.string().uuid(),
  complejoId: z.string().uuid(), // sede principal
  nombre: z.string().trim().min(1).max(100),
  // Sin tipo: el torneo toma el de su circuito.
  cupoParejas: z.coerce.number().int().min(3).max(64), // RF-08
  inscripcionCierraEn: fechaHora,
  jornadas,
  canchaIds, // RF-07: de uno o más complejos, con al menos una de la sede principal
});

// Sin canchaIds, el torneo usa todas las canchas de la sede principal.
export const torneoEntradaSchema = campos.extend({ canchaIds: canchaIds.optional() });
export type TorneoEntrada = z.infer<typeof torneoEntradaSchema>;

export const torneoEdicionSchema = campos.partial();
export type TorneoEdicion = z.infer<typeof torneoEdicionSchema>;

export const torneoFiltroSchema = z.object({
  circuitoId: z.string().uuid().optional(),
  estado: z.enum(estadosTorneo).optional(),
});
export type TorneoFiltro = z.infer<typeof torneoFiltroSchema>;

// Sin fecha se usa la que ya tiene el torneo. Para reabrir hace falta una fecha futura.
export const abrirInscripcionSchema = z.object({ inscripcionCierraEn: fechaHora.optional() });
export type AbrirInscripcion = z.infer<typeof abrirInscripcionSchema>;

export const avisoSchema = z.object({
  codigo: z.enum([
    'TURNOS_INSUFICIENTES',
    'PARTIDOS_SUPERPUESTOS',
    'PARTIDOS_NO_SEGUIDOS',
    'FUERA_DE_SEDE',
  ]),
  mensaje: z.string(),
});
export type Aviso = z.infer<typeof avisoSchema>;

export const torneoSchema = z.object({
  id: z.string().uuid(),
  circuitoId: z.string().uuid(),
  complejoId: z.string().uuid(),
  nombre: z.string(),
  tipo: z.enum(tiposTorneo),
  estado: z.enum(estadosTorneo),
  cupoParejas: z.number().int(),
  parejasConfirmadas: z.number().int(),
  inscripcionCierraEn: z.string(),
  codigoPublico: z.string().nullable(),
  bannerId: z.string().uuid().nullable(),
  jornadas: z.array(z.object({ inicio: z.string(), fin: z.string() })),
  canchaIds: z.array(z.string().uuid()),
  avisos: z.array(avisoSchema),
});
export type Torneo = z.infer<typeof torneoSchema>;

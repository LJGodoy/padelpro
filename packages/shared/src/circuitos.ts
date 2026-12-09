import { z } from 'zod';
import { tiposTorneo } from './torneos';

// Pedidos y respuestas de /circuitos y /complejos (docs/openapi.yaml). Los usan la API y la web.
const nombre = z.string().trim().min(1).max(100);

// RN-01: una categoría pura va de 1 a 8; una suma, de 2 a 16.
export const circuitoEntradaSchema = z
  .object({
    nombre,
    // El circuito fija el tipo de sus torneos y de su ranking: no se cambia después.
    tipo: z.enum(tiposTorneo),
    tipoCategoria: z.enum(['PURA', 'SUMA']),
    valorCategoria: z.coerce.number().int(),
  })
  .superRefine(({ tipoCategoria, valorCategoria }, ctx) => {
    const [min, max] = tipoCategoria === 'PURA' ? [1, 8] : [2, 16];
    if (valorCategoria < min || valorCategoria > max) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['valorCategoria'],
        message: `Tiene que ser de ${min} a ${max}.`,
      });
    }
  });
export type CircuitoEntrada = z.infer<typeof circuitoEntradaSchema>;

export const circuitoEdicionSchema = z.object({ nombre });
export type CircuitoEdicion = z.infer<typeof circuitoEdicionSchema>;

export const circuitoSchema = z.object({
  id: z.string().uuid(),
  nombre: z.string(),
  slug: z.string(),
  tipo: z.enum(tiposTorneo),
  tipoCategoria: z.enum(['PURA', 'SUMA']),
  valorCategoria: z.number().int(),
});
export type Circuito = z.infer<typeof circuitoSchema>;

export const complejoEntradaSchema = z.object({
  nombre,
  direccion: z.string().trim().min(1).max(200),
});
export type ComplejoEntrada = z.infer<typeof complejoEntradaSchema>;

export const canchaEntradaSchema = z.object({ nombre: z.string().trim().min(1).max(50) });
export type CanchaEntrada = z.infer<typeof canchaEntradaSchema>;

export const canchaSchema = z.object({ id: z.string().uuid(), nombre: z.string() });
export type Cancha = z.infer<typeof canchaSchema>;

export const complejoSchema = z.object({
  id: z.string().uuid(),
  nombre: z.string(),
  direccion: z.string(),
  canchas: z.array(canchaSchema),
});
export type Complejo = z.infer<typeof complejoSchema>;

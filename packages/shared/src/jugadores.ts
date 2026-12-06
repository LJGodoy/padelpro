import { z } from 'zod';
import { jugadorSoyNuevoSchema } from './inscripcion';

// Pedidos y respuestas de /jugadores y /admin/duenos (docs/openapi.yaml). Los usan la API y la web.

// Listas largas por página (docs/api.md sección 1).
export const paginaSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type PaginaPedido = z.infer<typeof paginaSchema>;

export const paginaDe = <T extends z.ZodTypeAny>(item: T) =>
  z.object({
    data: z.array(item),
    total: z.number().int(),
    page: z.number().int(),
    pageSize: z.number().int(),
  });
export interface Pagina<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
}

export const jugadorFiltroSchema = paginaSchema.extend({
  buscar: z.string().trim().max(100).optional(),
});
export type JugadorFiltro = z.infer<typeof jugadorFiltroSchema>;

// RF-22: el DNI no se corrige; identifica al jugador en el listado del dueño.
export const jugadorEdicionSchema = jugadorSoyNuevoSchema
  .pick({ nombre: true, apellido: true, sexo: true, categoria: true, telefono: true })
  .partial();
export type JugadorEdicion = z.infer<typeof jugadorEdicionSchema>;

export const cambioCategoriaSchema = z.object({
  categoriaAnterior: z.number().int(),
  categoriaNueva: z.number().int(),
  cambiadaEn: z.string(),
  cambiadaPor: z.string(), // nombre y apellido de quien la cambió
});
export type CambioCategoria = z.infer<typeof cambioCategoriaSchema>;

export const cuentaDuenoSchema = z.object({
  id: z.string().uuid(),
  nombre: z.string(),
  apellido: z.string(),
  email: z.string().email(),
  creadoEn: z.string(),
  suspendidoEn: z.string().nullable(),
});
export type CuentaDueno = z.infer<typeof cuentaDuenoSchema>;

export const suspensionSchema = z.object({ suspendida: z.boolean() });
export type Suspension = z.infer<typeof suspensionSchema>;

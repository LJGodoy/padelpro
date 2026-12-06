import {
  cambioCategoriaSchema,
  jugadorSchema,
  jugadorSoyNuevoSchema,
  paginaDe,
  z,
} from '@padelpro/shared';
import { pedir } from '../../api/cliente';

export type { CambioCategoria, Jugador } from '@padelpro/shared';

// En el formulario se mandan los cinco campos; la API los acepta parciales.
export const jugadorEdicionSchema = jugadorSoyNuevoSchema.pick({
  nombre: true,
  apellido: true,
  sexo: true,
  categoria: true,
  telefono: true,
});
export type JugadorEdicion = z.infer<typeof jugadorEdicionSchema>;

export const TAMANO_PAGINA = 20;

export async function listarJugadores(buscar: string, page: number) {
  const params = new URLSearchParams({ page: String(page), pageSize: String(TAMANO_PAGINA) });
  if (buscar) params.set('buscar', buscar);
  return paginaDe(jugadorSchema).parse(await pedir(`/jugadores?${params}`));
}
export const editarJugador = async (id: string, datos: JugadorEdicion) =>
  jugadorSchema.parse(await pedir(`/jugadores/${id}`, 'PATCH', datos));
export const verCategorias = async (id: string) =>
  z.array(cambioCategoriaSchema).parse(await pedir(`/jugadores/${id}/categorias`));

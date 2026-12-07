import { jugadorSchema, parejaSchema, torneoSchema, z } from '@padelpro/shared';
import type { JugadorSoyNuevo } from '@padelpro/shared';
import { pedir } from '../../api/cliente';

export type { Pareja } from '@padelpro/shared';

export const listarParejas = async (torneoId: string) =>
  z.array(parejaSchema).parse(await pedir(`/torneos/${torneoId}/parejas`));
export const confirmarPareja = async (id: string, confirmada: boolean) =>
  parejaSchema.parse(await pedir(`/parejas/${id}/confirmacion`, 'PUT', { confirmada }));
export const cerrarInscripcion = async (torneoId: string) =>
  torneoSchema.parse(await pedir(`/torneos/${torneoId}/cerrar-inscripcion`, 'POST'));

// shortcut: esquemas locales hasta que packages/shared tenga los de P-08 (docs/openapi.yaml).
/** JugadorManual: uno del listado del dueño (jugadorId) o uno nuevo, sin "tipo". */
export type JugadorManual = { jugadorId: string } | Omit<JugadorSoyNuevo, 'tipo'>;

/** RF-21: busca en el listado del dueño; la API busca por nombre, apellido o DNI, acá se exige el DNI exacto. */
export const buscarEnMisJugadores = async (dni: string) => {
  const { data } = z
    .object({ data: z.array(jugadorSchema) })
    .parse(await pedir(`/jugadores?buscar=${encodeURIComponent(dni)}`));
  return data.find((j) => j.dni === dni) ?? null;
};
export const cargarPareja = async (torneoId: string, jugadores: JugadorManual[]) =>
  parejaSchema.parse(await pedir(`/torneos/${torneoId}/parejas`, 'POST', { jugadores }));
/** RF-18: otra pareja toma el lugar de una que todavía no jugó. */
export const reemplazarPareja = async (id: string, jugadores: JugadorManual[]) =>
  parejaSchema.parse(await pedir(`/parejas/${id}/reemplazo`, 'POST', { jugadores }));
export const darDeBajaPareja = async (id: string) => {
  await pedir(`/parejas/${id}`, 'DELETE');
};
export const marcarPago = async (parejaId: string, jugadorId: string, pago: boolean) => {
  await pedir(`/parejas/${parejaId}/jugadores/${jugadorId}/pago`, 'PUT', { pago });
};

import { parejaSchema, torneoSchema, z } from '@padelpro/shared';
import { pedir } from '../../api/cliente';

export type { Pareja } from '@padelpro/shared';

export const listarParejas = async (torneoId: string) =>
  z.array(parejaSchema).parse(await pedir(`/torneos/${torneoId}/parejas`));
export const confirmarPareja = async (id: string, confirmada: boolean) =>
  parejaSchema.parse(await pedir(`/parejas/${id}/confirmacion`, 'PUT', { confirmada }));
export const cerrarInscripcion = async (torneoId: string) =>
  torneoSchema.parse(await pedir(`/torneos/${torneoId}/cerrar-inscripcion`, 'POST'));

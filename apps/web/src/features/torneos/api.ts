import { torneoSchema, z } from '@padelpro/shared';
import type { AbrirInscripcion, TorneoEdicion, TorneoEntrada } from '@padelpro/shared';
import { pedir } from '../../api/cliente';

export const listarTorneos = async (circuitoId?: string) =>
  z
    .array(torneoSchema)
    .parse(await pedir(circuitoId ? `/torneos?circuitoId=${circuitoId}` : '/torneos'));
export const verTorneo = async (id: string) => torneoSchema.parse(await pedir(`/torneos/${id}`));
export const crearTorneo = async (datos: TorneoEntrada) =>
  torneoSchema.parse(await pedir('/torneos', 'POST', datos));
export const editarTorneo = async (id: string, datos: TorneoEdicion) =>
  torneoSchema.parse(await pedir(`/torneos/${id}`, 'PATCH', datos));
// El cuerpo es obligatorio aunque no lleve fecha (docs/api.md 2.5).
export const abrirInscripcion = async (id: string, datos: AbrirInscripcion) =>
  torneoSchema.parse(await pedir(`/torneos/${id}/abrir-inscripcion`, 'POST', datos));
export const subirBanner = async (id: string, imagen: Blob) =>
  torneoSchema.parse(await pedir(`/torneos/${id}/banner`, 'PUT', imagen));
export const quitarBanner = async (id: string) => {
  await pedir(`/torneos/${id}/banner`, 'DELETE');
};
export const cancelarTorneo = async (id: string) =>
  torneoSchema.parse(await pedir(`/torneos/${id}/cancelar`, 'POST'));

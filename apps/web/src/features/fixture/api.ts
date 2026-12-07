import {
  fixtureSchema,
  intercambioSchema,
  moverPartidoSchema,
  partidoMovidoSchema,
  torneoSchema,
} from '@padelpro/shared';
import type { Intercambio, MoverPartido, ResultadoEntrada } from '@padelpro/shared';
import { pedir } from '../../api/cliente';

export type { Aviso, Fixture, ParejaPublica, Partido, ResultadoEntrada } from '@padelpro/shared';

export const verFixture = async (torneoId: string) =>
  fixtureSchema.parse(await pedir(`/torneos/${torneoId}/fixture`));
export const armarFixture = async (torneoId: string) =>
  fixtureSchema.parse(await pedir(`/torneos/${torneoId}/fixture`, 'POST'));
export const intercambiarParejas = async (torneoId: string, datos: Intercambio) =>
  fixtureSchema.parse(await pedir(`/torneos/${torneoId}/fixture/intercambio`, 'POST', datos));
export const moverPartido = async (id: string, cambios: MoverPartido) =>
  partidoMovidoSchema.parse(await pedir(`/partidos/${id}`, 'PATCH', cambios));
export const iniciarTorneo = async (torneoId: string) =>
  torneoSchema.parse(await pedir(`/torneos/${torneoId}/iniciar`, 'POST'));

export const cargarResultado = async (id: string, datos: ResultadoEntrada) =>
  fixtureSchema.parse(await pedir(`/partidos/${id}/resultado`, 'PUT', datos));
export const finalizarTorneo = async (torneoId: string) =>
  torneoSchema.parse(await pedir(`/torneos/${torneoId}/finalizar`, 'POST'));

export { intercambioSchema, moverPartidoSchema };

import { canchaSchema, circuitoSchema, complejoSchema, z } from '@padelpro/shared';
import type {
  CanchaEntrada,
  CircuitoEdicion,
  CircuitoEntrada,
  ComplejoEntrada,
} from '@padelpro/shared';
import { pedir } from '../../api/cliente';

export const listarCircuitos = async () => z.array(circuitoSchema).parse(await pedir('/circuitos'));
export const crearCircuito = async (datos: CircuitoEntrada) =>
  circuitoSchema.parse(await pedir('/circuitos', 'POST', datos));
export const editarCircuito = async (id: string, datos: CircuitoEdicion) =>
  circuitoSchema.parse(await pedir(`/circuitos/${id}`, 'PATCH', datos));

export const listarComplejos = async () => z.array(complejoSchema).parse(await pedir('/complejos'));
export const crearComplejo = async (datos: ComplejoEntrada) =>
  complejoSchema.parse(await pedir('/complejos', 'POST', datos));
export const editarComplejo = async (id: string, datos: ComplejoEntrada) =>
  complejoSchema.parse(await pedir(`/complejos/${id}`, 'PATCH', datos));
export const agregarCancha = async (complejoId: string, datos: CanchaEntrada) =>
  canchaSchema.parse(await pedir(`/complejos/${complejoId}/canchas`, 'POST', datos));

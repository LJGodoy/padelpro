import { partidoAgendaSchema, z } from '@padelpro/shared';
import { pedir } from '../../api/cliente';

export type { PartidoAgenda } from '@padelpro/shared';

/** RF-38: partidos de un complejo en un día (de 6:00 a 6:00), de todos los torneos. */
export const verAgenda = async (complejoId: string, fecha: string) =>
  z
    .array(partidoAgendaSchema)
    .parse(await pedir(`/agenda?complejoId=${complejoId}&fecha=${fecha}`));

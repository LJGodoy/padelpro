import { useQuery } from '@tanstack/react-query';
import {
  circuitoPublicoSchema,
  filaRankingSchema,
  inscripcionRespuestaSchema,
  jugadorEncontradoSchema,
  torneoPublicoSchema,
} from '@padelpro/shared';
import type { InscripcionEntrada, TipoTorneo } from '@padelpro/shared';
import { ErrorApi, pedir } from '../../api/cliente';

const ruta = (codigo: string) => `/publico/torneos/${encodeURIComponent(codigo)}`;
const rutaCircuito = (slug: string) => `/publico/circuitos/${encodeURIComponent(slug)}`;

export const verCircuitoPublico = async (slug: string) =>
  circuitoPublicoSchema.parse(await pedir(rutaCircuito(slug)));
/** Sin año, la API usa el año en curso. */
export const verRanking = async (slug: string, tipo: TipoTorneo, anio?: number) =>
  filaRankingSchema
    .array()
    .parse(await pedir(`${rutaCircuito(slug)}/ranking?tipo=${tipo}${anio ? `&anio=${anio}` : ''}`));

export const verTorneoPublico = async (codigo: string) =>
  torneoPublicoSchema.parse(await pedir(ruta(codigo)));
export const buscarJugador = async (codigo: string, dni: string) =>
  jugadorEncontradoSchema.parse(await pedir(`${ruta(codigo)}/buscar-jugador`, 'POST', { dni }));
export const inscribirPareja = async (codigo: string, datos: InscripcionEntrada) =>
  inscripcionRespuestaSchema.parse(await pedir(`${ruta(codigo)}/parejas`, 'POST', datos));

export const useTorneoPublico = (codigo: string) =>
  useQuery({ queryKey: ['publico', codigo], queryFn: () => verTorneoPublico(codigo) });

/** Cualquier fallo a ErrorApi; el 429 con un mensaje que dice qué hacer. */
export function aErrorApi(e: unknown): ErrorApi {
  if (!(e instanceof ErrorApi)) {
    return new ErrorApi('ERROR_INTERNO', 'Algo salió mal. Probá de nuevo en unos minutos.');
  }
  if (e.status === 429) {
    return new ErrorApi(
      e.code,
      'Hiciste demasiados intentos seguidos. Esperá unos minutos y probá de nuevo.',
      [],
      429,
    );
  }
  return e;
}

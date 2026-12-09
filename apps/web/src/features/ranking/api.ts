import { rankingSchema, torneosDelJugadorSchema } from '@padelpro/shared';
import { pedir } from '../../api/cliente';

/** De dónde sale un ranking: el del dueño (con sesión) o el público (por slug). Sin año, el en curso. */
export interface FuenteRanking {
  /** Para la clave de caché: distinta por circuito y por lado. */
  clave: readonly string[];
  ranking: (anio?: number) => Promise<ReturnType<typeof rankingSchema.parse>>;
  detalle: (
    jugadorId: string,
    anio: number,
  ) => Promise<ReturnType<typeof torneosDelJugadorSchema.parse>>;
}

const conAnio = (anio?: number) => (anio ? `?anio=${anio}` : '');

const fuente = (base: string, clave: readonly string[]): FuenteRanking => ({
  clave,
  ranking: async (anio) => rankingSchema.parse(await pedir(`${base}/ranking${conAnio(anio)}`)),
  detalle: async (jugadorId, anio) =>
    torneosDelJugadorSchema.parse(
      await pedir(`${base}/ranking/${encodeURIComponent(jugadorId)}${conAnio(anio)}`),
    ),
});

export const fuenteDelDueno = (circuitoId: string) =>
  fuente(`/circuitos/${encodeURIComponent(circuitoId)}`, ['ranking', 'dueno', circuitoId]);
export const fuentePublica = (slug: string) =>
  fuente(`/publico/circuitos/${encodeURIComponent(slug)}`, ['ranking', 'publico', slug]);

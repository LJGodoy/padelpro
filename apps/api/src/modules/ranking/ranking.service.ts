import { Injectable } from '@nestjs/common';
import {
  aIsoArgentina,
  type Ranking,
  type RankingFiltro,
  type TorneosDelJugador,
} from '@padelpro/shared';
import { ErrorApi } from '../../common/error-api';
import { cambioEnRanking } from './cambio';
import { RankingRepositorio } from './ranking.repositorio';

const anioDe = ({ anio }: RankingFiltro, ahora: Date): number =>
  anio ?? Number(aIsoArgentina(ahora).slice(0, 4));

// Ranking anual de un circuito (RN-07). Lo usan el dueño (este módulo) y la consulta pública.
@Injectable()
export class RankingService {
  constructor(private readonly repo: RankingRepositorio) {}

  anios(circuitoId: string): Promise<number[]> {
    return this.repo.anios(circuitoId);
  }

  async delDueno(duenoId: string, circuitoId: string): Promise<void> {
    if (!(await this.repo.circuitoDelDueno(circuitoId, duenoId))) {
      throw new ErrorApi('NO_ENCONTRADO', 'No encontramos ese circuito.');
    }
  }

  // Sin año, el año en curso en Argentina. Los empatados comparten puesto (lo da la vista).
  async ranking(circuitoId: string, filtro: RankingFiltro, ahora = new Date()): Promise<Ranking> {
    const anio = anioDe(filtro, ahora);
    const [anios, { filas, jugadores, puntajes, cambios }] = await Promise.all([
      this.repo.anios(circuitoId),
      this.repo.ranking(circuitoId, anio),
    ]);
    const datos = new Map(jugadores.map((j) => [j.id, j]));
    const primerTorneo = new Map<string, Date>();
    for (const { jugadorId, torneo } of puntajes) {
      const previo = primerTorneo.get(jugadorId);
      if (!previo || torneo.finalizadoEn! < previo)
        primerTorneo.set(jugadorId, torneo.finalizadoEn!);
    }
    return {
      anio,
      anios,
      filas: filas
        .map(({ jugadorId, ...fila }) => {
          const { nombre, apellido, categoria } = datos.get(jugadorId)!;
          const desde = primerTorneo.get(jugadorId);
          const historial = cambios.filter((c) => c.jugadorId === jugadorId);
          return {
            jugadorId,
            ...fila,
            nombre,
            apellido,
            cambio: desde ? cambioEnRanking(categoria, historial, desde) : null,
          };
        })
        .sort(
          (a, b) =>
            a.puesto - b.puesto ||
            a.apellido.localeCompare(b.apellido) ||
            a.nombre.localeCompare(b.nombre),
        ),
    };
  }

  async torneosDelJugador(
    circuitoId: string,
    jugadorId: string,
    filtro: RankingFiltro,
    ahora = new Date(),
  ): Promise<TorneosDelJugador> {
    const anio = anioDe(filtro, ahora);
    const puntajes = await this.repo.puntajesDelJugador(circuitoId, anio, jugadorId);
    const jugador = puntajes.length > 0 && (await this.repo.jugador(jugadorId));
    if (!jugador) throw new ErrorApi('NO_ENCONTRADO', 'No encontramos ese jugador en el ranking.');
    return {
      anio,
      ...jugador,
      puntos: puntajes.reduce((s, p) => s + p.puntos, 0),
      torneos: puntajes.map(({ instancia, puntos, torneo }) => ({
        nombre: torneo.nombre,
        codigo: torneo.codigoPublico,
        finalizadoEn: aIsoArgentina(torneo.finalizadoEn!),
        instancia,
        puntos,
      })),
    };
  }
}

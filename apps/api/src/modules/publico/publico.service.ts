import { Injectable } from '@nestjs/common';
import {
  type CircuitoPublico,
  type Ranking,
  type RankingFiltro,
  type TorneoPublico,
  type TorneosDelJugador,
} from '@padelpro/shared';
import { ErrorApi } from '../../common/error-api';
import { FixtureService } from '../fixture/fixture.service';
import { estadoEfectivo } from '../torneos/estados';
import { TorneosService } from '../torneos/torneos.service';
import { RankingService } from '../ranking/ranking.service';
import { PublicoRepositorio } from './publico.repositorio';

// Consulta pública (P-12, CU-16): sin sesión, y sin datos de contacto de los jugadores.
@Injectable()
export class PublicoService {
  constructor(
    private readonly repo: PublicoRepositorio,
    private readonly torneos: TorneosService,
    private readonly fixture: FixtureService,
    private readonly rankings: RankingService,
  ) {}

  // El fixture se muestra desde que el torneo empieza.
  async verTorneo(codigo: string, ahora = new Date()): Promise<TorneoPublico> {
    const { id, torneo } = await this.torneos.verPublico(codigo, ahora);
    if (torneo.estado !== 'EN_JUEGO' && torneo.estado !== 'FINALIZADO') return torneo;
    return { ...torneo, fixture: await this.fixture.verPublico(id) };
  }

  // Los circuitos de dueños suspendidos siguen visibles (CU-17).
  async verCircuito(slug: string, ahora = new Date()): Promise<CircuitoPublico> {
    const { id, torneos, ...circuito } = await this.circuitoOFalla(slug);
    return {
      ...circuito,
      aniosRanking: await this.rankings.anios(id),
      torneos: torneos.map((t) => ({
        codigo: t.codigoPublico!, // los que no son borrador siempre lo tienen
        nombre: t.nombre,
        tipo: t.tipo,
        estado: estadoEfectivo(t, ahora),
      })),
    };
  }

  async ranking(slug: string, filtro: RankingFiltro): Promise<Ranking> {
    const { id } = await this.circuitoOFalla(slug);
    return this.rankings.ranking(id, filtro);
  }

  async torneosDelJugador(
    slug: string,
    jugadorId: string,
    filtro: RankingFiltro,
  ): Promise<TorneosDelJugador> {
    const { id } = await this.circuitoOFalla(slug);
    return this.rankings.torneosDelJugador(id, jugadorId, filtro);
  }

  private async circuitoOFalla(slug: string) {
    const circuito = await this.repo.circuito(slug);
    if (!circuito) throw new ErrorApi('NO_ENCONTRADO', 'No encontramos ese circuito.');
    return circuito;
  }
}

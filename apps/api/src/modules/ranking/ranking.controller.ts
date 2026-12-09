import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  rankingFiltroSchema,
  z,
  type Ranking,
  type RankingFiltro,
  type TorneosDelJugador,
} from '@padelpro/shared';
import { UsuarioActual, type UsuarioSesion } from '../../common/sesion';
import { PipeZod } from '../../common/validacion';
import { RankingService } from './ranking.service';

const idSchema = new PipeZod(z.string().uuid());

@Controller('circuitos')
export class RankingController {
  constructor(private readonly ranking: RankingService) {}

  @Get(':id/ranking')
  async ver(
    @UsuarioActual() usuario: UsuarioSesion,
    @Param('id', idSchema) id: string,
    @Query(new PipeZod(rankingFiltroSchema)) filtro: RankingFiltro,
  ): Promise<Ranking> {
    await this.ranking.delDueno(usuario.id, id);
    return this.ranking.ranking(id, filtro);
  }

  @Get(':id/ranking/:jugadorId')
  async torneosDelJugador(
    @UsuarioActual() usuario: UsuarioSesion,
    @Param('id', idSchema) id: string,
    @Param('jugadorId', idSchema) jugadorId: string,
    @Query(new PipeZod(rankingFiltroSchema)) filtro: RankingFiltro,
  ): Promise<TorneosDelJugador> {
    await this.ranking.delDueno(usuario.id, id);
    return this.ranking.torneosDelJugador(id, jugadorId, filtro);
  }
}

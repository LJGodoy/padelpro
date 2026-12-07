import { Controller, Get, Param, Query, Res } from '@nestjs/common';
import {
  rankingFiltroSchema,
  type CircuitoPublico,
  type FilaRanking,
  type RankingFiltro,
  type TorneoPublico,
} from '@padelpro/shared';
import { Publica } from '../../common/sesion';
import { PipeZod } from '../../common/validacion';
import { PublicoService } from './publico.service';

interface Respuesta {
  setHeader(nombre: string, valor: string): void;
}

// ADR-15: el CDN de Vercel guarda la respuesta 30 s; el navegador siempre pregunta.
const CACHE = 'public, max-age=0, s-maxage=30';
const conCache = (res: Respuesta): void => res.setHeader('Cache-Control', CACHE);

@Publica()
@Controller('publico')
export class PublicoController {
  constructor(private readonly publico: PublicoService) {}

  @Get('torneos/:codigo')
  verTorneo(
    @Param('codigo') codigo: string,
    @Res({ passthrough: true }) res: Respuesta,
  ): Promise<TorneoPublico> {
    conCache(res);
    return this.publico.verTorneo(codigo);
  }

  @Get('circuitos/:slug')
  verCircuito(
    @Param('slug') slug: string,
    @Res({ passthrough: true }) res: Respuesta,
  ): Promise<CircuitoPublico> {
    conCache(res);
    return this.publico.verCircuito(slug);
  }

  @Get('circuitos/:slug/ranking')
  ranking(
    @Param('slug') slug: string,
    @Query(new PipeZod(rankingFiltroSchema)) filtro: RankingFiltro,
    @Res({ passthrough: true }) res: Respuesta,
  ): Promise<FilaRanking[]> {
    conCache(res);
    return this.publico.ranking(slug, filtro);
  }
}

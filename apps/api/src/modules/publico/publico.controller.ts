import { Controller, Get, Param, Query, Res } from '@nestjs/common';
import {
  rankingFiltroSchema,
  type CircuitoPublico,
  type Ranking,
  type RankingFiltro,
  type TorneoPublico,
  type TorneosDelJugador,
} from '@padelpro/shared';
import { Publica } from '../../common/sesion';
import { PipeZod, pipeRuta } from '../../common/validacion';
import { PublicoService } from './publico.service';

interface Respuesta {
  setHeader(nombre: string, valor: string): void;
}

// ADR-15: el CDN de Vercel guarda la respuesta 30 s; el navegador siempre pregunta.
const CACHE = 'public, max-age=0, s-maxage=30';
const conCache = (res: Respuesta): void => res.setHeader('Cache-Control', CACHE);

// randomBytes(15) en base64url (torneos.service) y slugDe (circuitos.service, hasta 120).
export const pipeCodigo = pipeRuta(/^[A-Za-z0-9_-]{20}$/, 'ese torneo');
const pipeSlug = pipeRuta(/^(?!.{121})[a-z0-9]+(?:-[a-z0-9]+)*$/, 'ese circuito');
const pipeJugador = pipeRuta(/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i, 'ese jugador');

@Publica()
@Controller('publico')
export class PublicoController {
  constructor(private readonly publico: PublicoService) {}

  @Get('torneos/:codigo')
  verTorneo(
    @Param('codigo', pipeCodigo) codigo: string,
    @Res({ passthrough: true }) res: Respuesta,
  ): Promise<TorneoPublico> {
    conCache(res);
    return this.publico.verTorneo(codigo);
  }

  @Get('circuitos/:slug')
  verCircuito(
    @Param('slug', pipeSlug) slug: string,
    @Res({ passthrough: true }) res: Respuesta,
  ): Promise<CircuitoPublico> {
    conCache(res);
    return this.publico.verCircuito(slug);
  }

  @Get('circuitos/:slug/ranking')
  ranking(
    @Param('slug', pipeSlug) slug: string,
    @Query(new PipeZod(rankingFiltroSchema)) filtro: RankingFiltro,
    @Res({ passthrough: true }) res: Respuesta,
  ): Promise<Ranking> {
    conCache(res);
    return this.publico.ranking(slug, filtro);
  }

  @Get('circuitos/:slug/ranking/:jugadorId')
  torneosDelJugador(
    @Param('slug', pipeSlug) slug: string,
    @Param('jugadorId', pipeJugador) jugadorId: string,
    @Query(new PipeZod(rankingFiltroSchema)) filtro: RankingFiltro,
    @Res({ passthrough: true }) res: Respuesta,
  ): Promise<TorneosDelJugador> {
    conCache(res);
    return this.publico.torneosDelJugador(slug, jugadorId, filtro);
  }
}

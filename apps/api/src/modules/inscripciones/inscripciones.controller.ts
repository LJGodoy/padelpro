import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Req,
  Res,
  StreamableFile,
} from '@nestjs/common';
import {
  buscarJugadorSchema,
  inscripcionEntradaSchema,
  z,
  type BuscarJugador,
  type InscripcionEntrada,
  type InscripcionRespuesta,
  type JugadorEncontrado,
  type TorneoPublico,
} from '@padelpro/shared';
import { ipDelVisitante } from '../../common/ip-visitante';
import { Publica } from '../../common/sesion';
import { PipeZod } from '../../common/validacion';
import { TorneosService } from '../torneos/torneos.service';
import { InscripcionesService } from './inscripciones.service';

// Tipos mínimos de express, como en auth.controller.ts.
interface Peticion {
  headers: Record<string, string | string[] | undefined>;
  socket: { remoteAddress?: string };
}
interface Respuesta {
  setHeader(nombre: string, valor: string): void;
}

const idSchema = new PipeZod(z.string().uuid());

// Páginas públicas de P-06 (RNF-04): sin sesión.
@Publica()
@Controller('publico')
export class InscripcionesController {
  constructor(
    private readonly inscripciones: InscripcionesService,
    private readonly torneos: TorneosService,
  ) {}

  @Get('torneos/:codigo')
  verTorneo(@Param('codigo') codigo: string): Promise<TorneoPublico> {
    return this.torneos.verPublico(codigo);
  }

  // Cada imagen nueva tiene otro id (docs/api.md 2.8): la copia del navegador y de Vercel no vence.
  // Solo en la respuesta correcta: un 404 no se guarda.
  @Get('banners/:id')
  async verBanner(
    @Param('id', idSchema) id: string,
    @Res({ passthrough: true }) res: Respuesta,
  ): Promise<StreamableFile> {
    const imagen = await this.torneos.verBanner(id);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    return new StreamableFile(imagen, { type: 'image/jpeg' });
  }

  @Post('torneos/:codigo/buscar-jugador')
  @HttpCode(200)
  buscarJugador(
    @Param('codigo') codigo: string,
    @Body(new PipeZod(buscarJugadorSchema)) datos: BuscarJugador,
    @Req() req: Peticion,
  ): Promise<JugadorEncontrado> {
    return this.inscripciones.buscarJugador(codigo, datos, ipDelVisitante(req));
  }

  @Post('torneos/:codigo/parejas')
  inscribir(
    @Param('codigo') codigo: string,
    @Body(new PipeZod(inscripcionEntradaSchema)) datos: InscripcionEntrada,
    @Req() req: Peticion,
  ): Promise<InscripcionRespuesta> {
    return this.inscripciones.inscribir(codigo, datos, ipDelVisitante(req));
  }
}

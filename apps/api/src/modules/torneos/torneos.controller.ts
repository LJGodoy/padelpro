import type { Readable } from 'node:stream';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import {
  abrirInscripcionSchema,
  BANNER_BYTES_MAXIMO,
  torneoEdicionSchema,
  torneoEntradaSchema,
  torneoFiltroSchema,
  z,
  type AbrirInscripcion,
  type Torneo,
  type TorneoEdicion,
  type TorneoEntrada,
  type TorneoFiltro,
} from '@padelpro/shared';
import { UsuarioActual, type UsuarioSesion } from '../../common/sesion';
import { PipeZod } from '../../common/validacion';
import { leerCuerpo } from './banner';
import { TorneosService } from './torneos.service';

const idSchema = new PipeZod(z.string().uuid());

@Controller('torneos')
export class TorneosController {
  constructor(private readonly torneos: TorneosService) {}

  @Get()
  listar(
    @UsuarioActual() usuario: UsuarioSesion,
    @Query(new PipeZod(torneoFiltroSchema)) filtro: TorneoFiltro,
  ): Promise<Torneo[]> {
    return this.torneos.listar(usuario.id, filtro);
  }

  @Post()
  crear(
    @UsuarioActual() usuario: UsuarioSesion,
    @Body(new PipeZod(torneoEntradaSchema)) datos: TorneoEntrada,
  ): Promise<Torneo> {
    return this.torneos.crear(usuario.id, datos);
  }

  @Get(':id')
  ver(@UsuarioActual() usuario: UsuarioSesion, @Param('id', idSchema) id: string): Promise<Torneo> {
    return this.torneos.ver(usuario.id, id);
  }

  @Patch(':id')
  editar(
    @UsuarioActual() usuario: UsuarioSesion,
    @Param('id', idSchema) id: string,
    @Body(new PipeZod(torneoEdicionSchema)) datos: TorneoEdicion,
  ): Promise<Torneo> {
    return this.torneos.editar(usuario.id, id, datos);
  }

  // El cuerpo son los bytes de la imagen (image/jpeg en el contrato); el tipo se comprueba por contenido.
  @Put(':id/banner')
  async subirBanner(
    @UsuarioActual() usuario: UsuarioSesion,
    @Param('id', idSchema) id: string,
    @Req() req: Readable,
  ): Promise<Torneo> {
    return this.torneos.subirBanner(usuario.id, id, await leerCuerpo(req, BANNER_BYTES_MAXIMO));
  }

  @Delete(':id/banner')
  @HttpCode(204)
  quitarBanner(
    @UsuarioActual() usuario: UsuarioSesion,
    @Param('id', idSchema) id: string,
  ): Promise<void> {
    return this.torneos.quitarBanner(usuario.id, id);
  }

  @Post(':id/abrir-inscripcion')
  @HttpCode(200)
  abrirInscripcion(
    @UsuarioActual() usuario: UsuarioSesion,
    @Param('id', idSchema) id: string,
    @Body(new PipeZod(abrirInscripcionSchema)) datos: AbrirInscripcion,
  ): Promise<Torneo> {
    return this.torneos.abrirInscripcion(usuario.id, id, datos);
  }

  @Post(':id/cerrar-inscripcion')
  @HttpCode(200)
  cerrarInscripcion(
    @UsuarioActual() usuario: UsuarioSesion,
    @Param('id', idSchema) id: string,
  ): Promise<Torneo> {
    return this.torneos.cerrarInscripcion(usuario.id, id);
  }

  @Post(':id/cancelar')
  @HttpCode(200)
  cancelar(
    @UsuarioActual() usuario: UsuarioSesion,
    @Param('id', idSchema) id: string,
  ): Promise<Torneo> {
    return this.torneos.cancelar(usuario.id, id);
  }
}

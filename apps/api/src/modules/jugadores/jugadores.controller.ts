import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import {
  jugadorEdicionSchema,
  jugadorFiltroSchema,
  z,
  type CambioCategoria,
  type Jugador,
  type JugadorEdicion,
  type JugadorFiltro,
  type Pagina,
} from '@padelpro/shared';
import { UsuarioActual, type UsuarioSesion } from '../../common/sesion';
import { PipeZod } from '../../common/validacion';
import { JugadoresService } from './jugadores.service';

const idSchema = new PipeZod(z.string().uuid());

@Controller('jugadores')
export class JugadoresController {
  constructor(private readonly jugadores: JugadoresService) {}

  @Get()
  listar(
    @UsuarioActual() usuario: UsuarioSesion,
    @Query(new PipeZod(jugadorFiltroSchema)) filtro: JugadorFiltro,
  ): Promise<Pagina<Jugador>> {
    return this.jugadores.listar(usuario.id, filtro);
  }

  @Patch(':id')
  editar(
    @UsuarioActual() usuario: UsuarioSesion,
    @Param('id', idSchema) id: string,
    @Body(new PipeZod(jugadorEdicionSchema)) datos: JugadorEdicion,
  ): Promise<Jugador> {
    return this.jugadores.editar(usuario.id, id, datos);
  }

  @Get(':id/categorias')
  cambios(
    @UsuarioActual() usuario: UsuarioSesion,
    @Param('id', idSchema) id: string,
  ): Promise<CambioCategoria[]> {
    return this.jugadores.cambios(usuario.id, id);
  }
}

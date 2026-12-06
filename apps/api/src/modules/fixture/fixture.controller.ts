import { Body, Controller, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import {
  intercambioSchema,
  moverPartidoSchema,
  z,
  type Fixture,
  type Intercambio,
  type MoverPartido,
  type PartidoMovido,
  type Torneo,
} from '@padelpro/shared';
import { UsuarioActual, type UsuarioSesion } from '../../common/sesion';
import { PipeZod } from '../../common/validacion';
import { FixtureService } from './fixture.service';

const idSchema = new PipeZod(z.string().uuid());

@Controller()
export class FixtureController {
  constructor(private readonly fixture: FixtureService) {}

  @Get('torneos/:id/fixture')
  ver(
    @UsuarioActual() usuario: UsuarioSesion,
    @Param('id', idSchema) id: string,
  ): Promise<Fixture> {
    return this.fixture.ver(usuario.id, id);
  }

  @Post('torneos/:id/fixture')
  armar(
    @UsuarioActual() usuario: UsuarioSesion,
    @Param('id', idSchema) id: string,
  ): Promise<Fixture> {
    return this.fixture.armar(usuario.id, id);
  }

  @Post('torneos/:id/fixture/intercambio')
  @HttpCode(200)
  intercambiar(
    @UsuarioActual() usuario: UsuarioSesion,
    @Param('id', idSchema) id: string,
    @Body(new PipeZod(intercambioSchema)) datos: Intercambio,
  ): Promise<Fixture> {
    return this.fixture.intercambiar(usuario.id, id, datos);
  }

  @Patch('partidos/:id')
  mover(
    @UsuarioActual() usuario: UsuarioSesion,
    @Param('id', idSchema) id: string,
    @Body(new PipeZod(moverPartidoSchema)) datos: MoverPartido,
  ): Promise<PartidoMovido> {
    return this.fixture.mover(usuario.id, id, datos);
  }

  // Vive acá y no en torneos porque necesita saber si el fixture está al día (EC-15).
  @Post('torneos/:id/iniciar')
  @HttpCode(200)
  iniciar(
    @UsuarioActual() usuario: UsuarioSesion,
    @Param('id', idSchema) id: string,
  ): Promise<Torneo> {
    return this.fixture.iniciar(usuario.id, id);
  }
}

import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put } from '@nestjs/common';
import {
  confirmacionSchema,
  pagoSchema,
  parejaManualSchema,
  z,
  type Confirmacion,
  type Pago,
  type Pareja,
  type ParejaManual,
} from '@padelpro/shared';
import { UsuarioActual, type UsuarioSesion } from '../../common/sesion';
import { PipeZod } from '../../common/validacion';
import { ParejasService } from './parejas.service';

const idSchema = new PipeZod(z.string().uuid());

@Controller()
export class ParejasController {
  constructor(private readonly parejas: ParejasService) {}

  @Get('torneos/:id/parejas')
  listar(
    @UsuarioActual() usuario: UsuarioSesion,
    @Param('id', idSchema) id: string,
  ): Promise<Pareja[]> {
    return this.parejas.listar(usuario.id, id);
  }

  @Put('parejas/:id/confirmacion')
  confirmar(
    @UsuarioActual() usuario: UsuarioSesion,
    @Param('id', idSchema) id: string,
    @Body(new PipeZod(confirmacionSchema)) datos: Confirmacion,
  ): Promise<Pareja> {
    return this.parejas.confirmar(usuario.id, id, datos);
  }

  @Post('torneos/:id/parejas')
  cargar(
    @UsuarioActual() usuario: UsuarioSesion,
    @Param('id', idSchema) id: string,
    @Body(new PipeZod(parejaManualSchema)) datos: ParejaManual,
  ): Promise<Pareja> {
    return this.parejas.cargar(usuario.id, id, datos);
  }

  @Delete('parejas/:id')
  @HttpCode(204)
  darDeBaja(
    @UsuarioActual() usuario: UsuarioSesion,
    @Param('id', idSchema) id: string,
  ): Promise<void> {
    return this.parejas.darDeBaja(usuario.id, id);
  }

  @Post('parejas/:id/reemplazo')
  reemplazar(
    @UsuarioActual() usuario: UsuarioSesion,
    @Param('id', idSchema) id: string,
    @Body(new PipeZod(parejaManualSchema)) datos: ParejaManual,
  ): Promise<Pareja> {
    return this.parejas.reemplazar(usuario.id, id, datos);
  }

  @Put('parejas/:id/jugadores/:jugadorId/pago')
  @HttpCode(204)
  marcarPago(
    @UsuarioActual() usuario: UsuarioSesion,
    @Param('id', idSchema) id: string,
    @Param('jugadorId', idSchema) jugadorId: string,
    @Body(new PipeZod(pagoSchema)) datos: Pago,
  ): Promise<void> {
    return this.parejas.marcarPago(usuario.id, id, jugadorId, datos);
  }
}

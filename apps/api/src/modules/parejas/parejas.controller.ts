import { Body, Controller, Get, Param, Put } from '@nestjs/common';
import { confirmacionSchema, z, type Confirmacion, type Pareja } from '@padelpro/shared';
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
}

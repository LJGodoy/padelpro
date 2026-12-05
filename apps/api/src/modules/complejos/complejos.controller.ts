import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import {
  canchaEntradaSchema,
  complejoEntradaSchema,
  z,
  type Cancha,
  type CanchaEntrada,
  type Complejo,
  type ComplejoEntrada,
} from '@padelpro/shared';
import { UsuarioActual, type UsuarioSesion } from '../../common/sesion';
import { PipeZod } from '../../common/validacion';
import { ComplejosService } from './complejos.service';

const idSchema = new PipeZod(z.string().uuid());

@Controller('complejos')
export class ComplejosController {
  constructor(private readonly complejos: ComplejosService) {}

  @Get()
  listar(@UsuarioActual() usuario: UsuarioSesion): Promise<Complejo[]> {
    return this.complejos.listar(usuario.id);
  }

  @Post()
  crear(
    @UsuarioActual() usuario: UsuarioSesion,
    @Body(new PipeZod(complejoEntradaSchema)) datos: ComplejoEntrada,
  ): Promise<Complejo> {
    return this.complejos.crear(usuario.id, datos);
  }

  @Patch(':id')
  editar(
    @UsuarioActual() usuario: UsuarioSesion,
    @Param('id', idSchema) id: string,
    @Body(new PipeZod(complejoEntradaSchema)) datos: ComplejoEntrada,
  ): Promise<Complejo> {
    return this.complejos.editar(usuario.id, id, datos);
  }

  @Post(':id/canchas')
  agregarCancha(
    @UsuarioActual() usuario: UsuarioSesion,
    @Param('id', idSchema) id: string,
    @Body(new PipeZod(canchaEntradaSchema)) datos: CanchaEntrada,
  ): Promise<Cancha> {
    return this.complejos.agregarCancha(usuario.id, id, datos);
  }
}

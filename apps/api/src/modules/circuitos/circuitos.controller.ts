import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import {
  circuitoEdicionSchema,
  circuitoEntradaSchema,
  z,
  type Circuito,
  type CircuitoEdicion,
  type CircuitoEntrada,
} from '@padelpro/shared';
import { UsuarioActual, type UsuarioSesion } from '../../common/sesion';
import { PipeZod } from '../../common/validacion';
import { CircuitosService } from './circuitos.service';

@Controller('circuitos')
export class CircuitosController {
  constructor(private readonly circuitos: CircuitosService) {}

  @Get()
  listar(@UsuarioActual() usuario: UsuarioSesion): Promise<Circuito[]> {
    return this.circuitos.listar(usuario.id);
  }

  @Post()
  crear(
    @UsuarioActual() usuario: UsuarioSesion,
    @Body(new PipeZod(circuitoEntradaSchema)) datos: CircuitoEntrada,
  ): Promise<Circuito> {
    return this.circuitos.crear(usuario.id, datos);
  }

  @Patch(':id')
  editar(
    @UsuarioActual() usuario: UsuarioSesion,
    @Param('id', new PipeZod(z.string().uuid())) id: string,
    @Body(new PipeZod(circuitoEdicionSchema)) datos: CircuitoEdicion,
  ): Promise<Circuito> {
    return this.circuitos.editar(usuario.id, id, datos);
  }
}

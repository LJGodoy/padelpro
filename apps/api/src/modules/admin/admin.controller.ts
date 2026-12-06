import { Body, Controller, Get, Param, Put, Query } from '@nestjs/common';
import {
  paginaSchema,
  suspensionSchema,
  z,
  type CuentaDueno,
  type Pagina,
  type PaginaPedido,
  type Suspension,
} from '@padelpro/shared';
import { SoloAdmin } from '../../common/sesion';
import { PipeZod } from '../../common/validacion';
import { AdminService } from './admin.service';

// RF-29: un dueño recibe SIN_PERMISO.
@SoloAdmin()
@Controller('admin/duenos')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get()
  listar(@Query(new PipeZod(paginaSchema)) pagina: PaginaPedido): Promise<Pagina<CuentaDueno>> {
    return this.admin.listar(pagina);
  }

  @Put(':id/suspension')
  cambiarSuspension(
    @Param('id', new PipeZod(z.string().uuid())) id: string,
    @Body(new PipeZod(suspensionSchema)) datos: Suspension,
  ): Promise<CuentaDueno> {
    return this.admin.cambiarSuspension(id, datos);
  }
}

import { Controller, Get } from '@nestjs/common';
import type { RespuestaSalud } from '@padelpro/shared';
import { Publica } from '../../common/sesion';

@Publica()
@Controller('salud')
export class SaludController {
  @Get()
  verSalud(): RespuestaSalud {
    return { estado: 'ok' };
  }
}

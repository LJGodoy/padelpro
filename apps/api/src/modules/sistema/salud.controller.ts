import { Controller, Get } from '@nestjs/common';
import type { RespuestaSalud } from '@padelpro/shared';

@Controller('salud')
export class SaludController {
  @Get()
  verSalud(): RespuestaSalud {
    return { estado: 'ok' };
  }
}

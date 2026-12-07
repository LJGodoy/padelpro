import { Controller, Post, Req, Res } from '@nestjs/common';
import type { Sesion } from '@padelpro/shared';
import { ipDelVisitante } from '../../common/ip-visitante';
import { Publica } from '../../common/sesion';
import { entregar, type Peticion, type Respuesta } from '../auth/auth.controller';
import { DemoService } from './demo.service';

// P-14: cada visitante recibe su propia cuenta de dueño con datos de ejemplo, ya con la sesión abierta.
@Publica()
@Controller('demo')
export class DemoController {
  constructor(private readonly demo: DemoService) {}

  @Post()
  async crear(@Req() req: Peticion, @Res({ passthrough: true }) res: Respuesta): Promise<Sesion> {
    return entregar(res, await this.demo.crear(ipDelVisitante(req)));
  }
}

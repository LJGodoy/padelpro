import { INestApplication } from '@nestjs/common';
import { FiltroErrores } from './filtro-errores';

export function configurarApp(app: INestApplication): void {
  app.setGlobalPrefix('api/v1');
  app.useGlobalFilters(new FiltroErrores());
}

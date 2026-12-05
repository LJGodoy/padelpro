import { INestApplication } from '@nestjs/common';
import { FiltroErrores } from './filtro-errores';
import { iniciarSentry } from './sentry';

export function configurarApp(app: INestApplication): void {
  iniciarSentry();
  app.setGlobalPrefix('api/v1');
  app.useGlobalFilters(new FiltroErrores());
}

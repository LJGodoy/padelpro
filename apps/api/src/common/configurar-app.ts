import { INestApplication } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import { FiltroErrores } from './filtro-errores';
import { iniciarSentry } from './sentry';

export function configurarApp(app: INestApplication): void {
  iniciarSentry();
  app.setGlobalPrefix('api/v1');
  app.use(cookieParser());
  app.useGlobalFilters(new FiltroErrores());
}

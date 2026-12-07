import { INestApplication } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import { FiltroErrores } from './filtro-errores';
import { iniciarSentry } from './sentry';

// Cabeceras de seguridad en toda respuesta. Cache-Control es el valor por defecto (rutas con sesión):
// las rutas públicas lo pisan con el suyo (publico.controller, verBanner).
const CABECERAS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'private, no-store',
};

export function configurarApp(app: INestApplication): void {
  iniciarSentry();
  (app.getHttpAdapter().getInstance() as { disable(clave: string): void }).disable('x-powered-by');
  app.use((_req: unknown, res: { setHeader(n: string, v: string): void }, next: () => void) => {
    for (const [nombre, valor] of Object.entries(CABECERAS)) res.setHeader(nombre, valor);
    next();
  });
  app.setGlobalPrefix('api/v1');
  app.use(cookieParser());
  app.useGlobalFilters(new FiltroErrores());
}

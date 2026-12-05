import * as Sentry from '@sentry/nestjs';
import type { ErrorEvent } from '@sentry/nestjs';

// EC-45: único lugar donde se limpia un evento antes de salir. Se conserva el tipo del error y la pila.
// Se descarta todo lo demás: el mensaje (puede traer un DNI o un mail), la petición (cuerpo, query,
// cookies, cabeceras, IP), el usuario, los datos extra y las migas de pan.
export function limpiarEvento(evento: ErrorEvent): ErrorEvent {
  delete evento.request;
  delete evento.user;
  delete evento.breadcrumbs;
  delete evento.extra;
  delete evento.message;
  delete evento.logentry;
  delete evento.transaction;
  delete evento.server_name;
  for (const e of evento.exception?.values ?? []) {
    delete e.value;
    for (const marco of e.stacktrace?.frames ?? []) delete marco.vars;
  }
  return evento;
}

// Sin SENTRY_DSN no se inicia nada: en desarrollo y en pruebas no sale ningún evento.
export function iniciarSentry(): void {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn || Sentry.getClient()) return;
  Sentry.init({
    dsn,
    environment: process.env.VERCEL_ENV ?? 'development',
    // El SDK ya no trae sendDefaultPii; dataCollection apaga cada categoría de datos personales.
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      stackFrameVariables: false,
    },
    beforeBreadcrumb: () => null,
    beforeSend: limpiarEvento,
  });
}

// En Vercel el proceso puede congelarse al responder: se espera el envío antes de contestar.
export async function informarError(error: unknown): Promise<void> {
  if (!Sentry.getClient()) return;
  Sentry.captureException(error);
  await Sentry.flush(2000).catch(() => false);
}

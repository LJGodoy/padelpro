import * as Sentry from '@sentry/react';
import type { ErrorEvent } from '@sentry/react';

// EC-45: único lugar donde se limpia un evento antes de salir. Se conserva el tipo del error y la pila.
// Se descarta todo lo demás: el mensaje (puede traer un DNI o un mail), la petición (dirección con
// query o fragmento, cabeceras, cookies), el usuario, los datos extra y las migas de pan.
export function limpiarEvento(evento: ErrorEvent): ErrorEvent {
  delete evento.request;
  delete evento.user;
  delete evento.breadcrumbs;
  delete evento.extra;
  delete evento.message;
  delete evento.logentry;
  delete evento.transaction;
  for (const e of evento.exception?.values ?? []) {
    delete e.value;
    for (const marco of e.stacktrace?.frames ?? []) delete marco.vars;
  }
  return evento;
}

// Sin VITE_SENTRY_DSN no se inicia nada: en desarrollo y en pruebas no sale ningún evento.
export function iniciarSentry(): void {
  const dsn = import.meta.env.VITE_SENTRY_DSN;
  if (!dsn) return;
  Sentry.init({
    dsn,
    environment: import.meta.env.VITE_VERCEL_ENV ?? 'development',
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

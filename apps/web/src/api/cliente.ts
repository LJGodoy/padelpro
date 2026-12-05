import { z } from 'zod';
import type { CodigoError, DetalleError } from '@padelpro/shared';
import { sesionSchema } from '../features/cuentas/esquemas';
import type { Sesion } from '../features/cuentas/esquemas';

const BASE = '/api/v1';

// shortcut: forma del error copiada de shared (respuestaErrorSchema); el dist CommonJS de shared no se puede importar como valor
// desde Vite (build: "is not exported"). Usar el de shared cuando compile a ESM.
const respuestaErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.array(z.object({ field: z.string(), message: z.string() })),
  }),
});

/** Error de la API en el formato del contrato, o SIN_CONEXION si el pedido ni llegó. */
export class ErrorApi extends Error {
  constructor(
    readonly code: CodigoError | 'SIN_CONEXION',
    message: string,
    readonly details: DetalleError[] = [],
    readonly status = 0,
  ) {
    super(message);
    this.name = 'ErrorApi';
  }
}

// La credencial vive solo en memoria: un F5 la pierde y se recupera con la cookie (POST /auth/refresh).
let accessToken: string | null = null;
let renovando: Promise<boolean> | null = null;
const oyentes = new Set<(sesion: Sesion | null) => void>();

export function fijarSesion(sesion: Sesion | null) {
  accessToken = sesion?.accessToken ?? null;
  oyentes.forEach((oyente) => oyente(sesion));
}

export function alCambiarSesion(oyente: (sesion: Sesion | null) => void) {
  oyentes.add(oyente);
  return () => void oyentes.delete(oyente);
}

async function aError(respuesta: Response): Promise<ErrorApi> {
  const cuerpo = respuestaErrorSchema.safeParse(await respuesta.json().catch(() => null));
  if (cuerpo.success) {
    const { code, message, details } = cuerpo.data.error;
    return new ErrorApi(code as CodigoError, message, details, respuesta.status);
  }
  return new ErrorApi(
    'ERROR_INTERNO',
    'Algo salió mal de nuestro lado. Probá de nuevo en unos minutos.',
    [],
    respuesta.status,
  );
}

async function enviar(ruta: string, metodo: string, cuerpo?: unknown): Promise<Response> {
  try {
    return await fetch(BASE + ruta, {
      method: metodo,
      credentials: 'include',
      headers: {
        ...(cuerpo === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    });
  } catch {
    throw new ErrorApi(
      'SIN_CONEXION',
      'No pudimos conectarnos. Revisá tu conexión y probá de nuevo.',
    );
  }
}

/** Renueva la credencial con la cookie. Varios pedidos que fallan a la vez comparten un solo refresh. */
export function renovarSesion(): Promise<boolean> {
  renovando ??= (async () => {
    try {
      const respuesta = await enviar('/auth/refresh', 'POST');
      const sesion = respuesta.ok ? sesionSchema.safeParse(await respuesta.json()) : null;
      fijarSesion(sesion?.success ? sesion.data : null);
      return !!sesion?.success;
    } catch {
      fijarSesion(null);
      return false;
    } finally {
      renovando = null;
    }
  })();
  return renovando;
}

/** Hace el pedido y devuelve el JSON (undefined si no hay contenido). Ante un 401 renueva y reintenta una vez. */
export async function pedir(ruta: string, metodo = 'GET', cuerpo?: unknown): Promise<unknown> {
  let respuesta = await enviar(ruta, metodo, cuerpo);
  // Los 401 de /auth/* son respuestas del propio login o refresh, no una credencial vencida.
  if (respuesta.status === 401 && !ruta.startsWith('/auth/') && (await renovarSesion())) {
    respuesta = await enviar(ruta, metodo, cuerpo);
  }
  if (!respuesta.ok) throw await aError(respuesta);
  return respuesta.status === 204 ? undefined : respuesta.json();
}

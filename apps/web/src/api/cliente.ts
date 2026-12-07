import { respuestaErrorSchema, sesionSchema } from '@padelpro/shared';
import type { CodigoError, DetalleError, Sesion } from '@padelpro/shared';

const BASE = '/api/v1';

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

// Las rutas /publico no llevan sesión: ni credencial, ni cookie, ni renovación (RNF-04).
const esPublica = (ruta: string) => ruta.startsWith('/publico/');

async function enviar(ruta: string, metodo: string, cuerpo?: unknown): Promise<Response> {
  try {
    return await fetch(BASE + ruta, {
      method: metodo,
      credentials: esPublica(ruta) ? 'omit' : 'include',
      headers: {
        ...(cuerpo === undefined
          ? {}
          : { 'Content-Type': cuerpo instanceof Blob ? cuerpo.type : 'application/json' }),
        ...(accessToken && !esPublica(ruta) ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      // Un Blob (el banner) va como bytes; lo demás, como JSON.
      body:
        cuerpo instanceof Blob ? cuerpo : cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    });
  } catch {
    throw new ErrorApi(
      'SIN_CONEXION',
      'No pudimos conectarnos. Revisá tu conexión y probá de nuevo.',
    );
  }
}

// La API rota la cookie de refresh y toma la reutilización de la vieja como robo: dos pestañas
// renovando a la vez cerrarían la sesión. El candado las pone en fila entre pestañas (la segunda
// manda la cookie ya rotada). Sin navigator.locks queda el comportamiento de una sola pestaña.
const conCandado = <T>(f: () => Promise<T>): Promise<T> =>
  typeof navigator !== 'undefined' && navigator.locks
    ? navigator.locks.request('padelpro-renovar', f)
    : f();

/** Renueva la credencial con la cookie. Varios pedidos que fallan a la vez comparten un solo refresh. */
export function renovarSesion(): Promise<boolean> {
  renovando ??= (async () => {
    try {
      const respuesta = await conCandado(() => enviar('/auth/refresh', 'POST'));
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
  // Los 401 de /auth/* son respuestas del propio login o refresh, no una credencial vencida; los de /publico no existen.
  if (
    respuesta.status === 401 &&
    !ruta.startsWith('/auth/') &&
    !esPublica(ruta) &&
    (await renovarSesion())
  ) {
    respuesta = await enviar(ruta, metodo, cuerpo);
  }
  if (!respuesta.ok) throw await aError(respuesta);
  return respuesta.status === 204 ? undefined : respuesta.json();
}

import { vi } from 'vitest';

export const usuarioPrueba = {
  id: '6f1c1b0e-0000-4000-8000-000000000001',
  rol: 'DUENO' as const,
  nombre: 'Ana',
  apellido: 'Prueba',
  email: 'ana@ejemplo.com',
  telefono: null,
  demoHasta: null,
};

export const sesionPrueba = { accessToken: 'token-1', usuario: usuarioPrueba };

export const json = (status: number, cuerpo?: unknown) =>
  new Response(cuerpo === undefined ? null : JSON.stringify(cuerpo), { status });

export const errorApi = (status: number, code: string, message: string, details = []) =>
  json(status, { error: { code, message, details } });

/** Reemplaza fetch por un simulacro que responde según el método y la ruta, sin el prefijo /api/v1. */
export function simularApi(respuestas: Record<string, () => Response | Promise<Response>>) {
  const fetchSimulado = vi.fn((url: string, init?: RequestInit) => {
    const clave = `${init?.method ?? 'GET'} ${url.replace('/api/v1', '')}`;
    const responder = respuestas[clave];
    if (!responder) throw new Error(`Pedido no previsto: ${clave}`);
    return Promise.resolve(responder());
  });
  vi.stubGlobal('fetch', fetchSimulado);
  return fetchSimulado;
}

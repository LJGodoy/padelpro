import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { json, errorApi, sesionPrueba, simularApi } from '../pruebas-http';
import { ErrorApi, fijarSesion, pedir } from './cliente';

beforeEach(() => fijarSesion(null));
afterEach(() => vi.unstubAllGlobals());

it('convierte la respuesta de error del contrato en un ErrorApi tipado', async () => {
  simularApi({
    'POST /circuitos': () =>
      errorApi(400, 'VALIDACION', 'Hay datos inválidos.', [
        { field: 'nombre', message: 'Es obligatorio.' },
      ] as never),
  });
  const error = await pedir('/circuitos', 'POST', {}).catch((e: unknown) => e);
  expect(error).toBeInstanceOf(ErrorApi);
  expect(error).toMatchObject({
    code: 'VALIDACION',
    status: 400,
    details: [{ field: 'nombre', message: 'Es obligatorio.' }],
  });
});

it('con una respuesta que no es del contrato devuelve un error genérico', async () => {
  simularApi({ 'GET /x': () => new Response('<html>', { status: 502 }) });
  await expect(pedir('/x')).rejects.toMatchObject({ code: 'ERROR_INTERNO', status: 502 });
});

it('si no hay red devuelve SIN_CONEXION', async () => {
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('fallo')));
  await expect(pedir('/x')).rejects.toMatchObject({ code: 'SIN_CONEXION' });
});

it('ante varios 401 a la vez renueva una sola vez y reintenta con la credencial nueva', async () => {
  fijarSesion({ ...sesionPrueba, accessToken: 'vencido' });
  let renovada = false;
  const fetchSimulado = vi.fn((url: string, init?: RequestInit) => {
    if (url.endsWith('/auth/refresh')) {
      renovada = true;
      return Promise.resolve(json(200, { ...sesionPrueba, accessToken: 'nuevo' }));
    }
    const autorizado = (init?.headers as Record<string, string>).Authorization === 'Bearer nuevo';
    return Promise.resolve(autorizado ? json(200, { ok: true }) : json(401));
  });
  vi.stubGlobal('fetch', fetchSimulado);

  const resultados = await Promise.all([pedir('/a'), pedir('/b'), pedir('/c')]);

  expect(resultados).toEqual([{ ok: true }, { ok: true }, { ok: true }]);
  expect(renovada).toBe(true);
  const renovaciones = fetchSimulado.mock.calls.filter(([u]) => u.endsWith('/auth/refresh'));
  expect(renovaciones).toHaveLength(1);
  expect(renovaciones[0]![1]).toMatchObject({ credentials: 'include', method: 'POST' });
});

it('si la renovación falla, descarta la sesión y devuelve el error original', async () => {
  fijarSesion(sesionPrueba);
  const oyente = vi.fn();
  const { alCambiarSesion } = await import('./cliente');
  const dejar = alCambiarSesion(oyente);
  simularApi({
    'GET /a': () => errorApi(401, 'NO_AUTENTICADO', 'Tu sesión venció.'),
    'POST /auth/refresh': () => errorApi(401, 'NO_AUTENTICADO', 'Tu sesión venció.'),
  });
  await expect(pedir('/a')).rejects.toMatchObject({ code: 'NO_AUTENTICADO' });
  expect(oyente).toHaveBeenLastCalledWith(null);
  dejar();
});

it('un 401 de /auth/login no dispara una renovación', async () => {
  const fetchSimulado = simularApi({
    'POST /auth/login': () =>
      errorApi(401, 'CREDENCIALES_INVALIDAS', 'Mail o contraseña incorrectos.'),
  });
  await expect(pedir('/auth/login', 'POST', {})).rejects.toMatchObject({
    code: 'CREDENCIALES_INVALIDAS',
  });
  expect(fetchSimulado).toHaveBeenCalledTimes(1);
});

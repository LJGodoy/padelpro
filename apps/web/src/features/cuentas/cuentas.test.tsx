import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { fijarSesion } from '../../api/cliente';
import { errorApi, json, sesionPrueba, simularApi } from '../../pruebas-http';

beforeEach(() => fijarSesion(null));
afterEach(() => vi.unstubAllGlobals());

// Arranca sin cookie de renovación, como un visitante nuevo.
const sinSesion = { 'POST /auth/refresh': () => errorApi(401, 'NO_AUTENTICADO', 'No hay sesión.') };

const abrir = (ruta: string) =>
  render(
    <MemoryRouter initialEntries={[ruta]}>
      <App />
    </MemoryRouter>,
  );

const escribir = (etiqueta: string | RegExp, valor: string) =>
  fireEvent.change(screen.getByLabelText(etiqueta), { target: { value: valor } });

function cuerpoDe(fetchSimulado: ReturnType<typeof simularApi>, clave: string) {
  const llamada = fetchSimulado.mock.calls.find(
    ([url, init]) => `${init?.method} ${url.replace('/api/v1', '')}` === clave,
  );
  return JSON.parse(llamada![1]!.body as string) as unknown;
}

it('la ruta protegida manda a ingresar si no hay sesión', async () => {
  simularApi(sinSesion);
  abrir('/panel');
  expect(await screen.findByRole('heading', { name: 'Ingresar' })).toBeInTheDocument();
});

it('la ruta protegida deja pasar si la cookie renueva la sesión', async () => {
  simularApi({ 'POST /auth/refresh': () => json(200, sesionPrueba) });
  abrir('/panel');
  expect(await screen.findByRole('heading', { name: 'Mis circuitos' })).toBeInTheDocument();
});

it('Salir cierra la sesión y vuelve a ingresar', async () => {
  const api = simularApi({
    'POST /auth/refresh': () => json(200, sesionPrueba),
    'POST /auth/logout': () => json(204),
  });
  abrir('/panel');
  fireEvent.click(await screen.findByRole('button', { name: 'Salir' }));
  expect(await screen.findByRole('heading', { name: 'Ingresar' })).toBeInTheDocument();
  expect(api.mock.calls.some(([u]) => u.endsWith('/auth/logout'))).toBe(true);
});

it('ingresar valida los campos sin llamar a la API', async () => {
  const api = simularApi(sinSesion);
  abrir('/ingresar');
  await screen.findByRole('heading', { name: 'Ingresar' });
  fireEvent.click(screen.getByRole('button', { name: 'Ingresar' }));
  expect(await screen.findByText('Ingresá tu mail.')).toBeInTheDocument();
  expect(screen.getByText('Ingresá tu contraseña.')).toBeInTheDocument();
  expect(screen.getByLabelText('Mail')).toHaveFocus();
  expect(api).toHaveBeenCalledTimes(1); // solo el refresh inicial
});

it('ingresar con datos correctos abre el panel', async () => {
  const api = simularApi({ ...sinSesion, 'POST /auth/login': () => json(200, sesionPrueba) });
  abrir('/ingresar');
  await screen.findByRole('heading', { name: 'Ingresar' });
  escribir('Mail', 'ana@ejemplo.com');
  escribir('Contraseña', 'secreta123');
  fireEvent.click(screen.getByRole('button', { name: 'Ingresar' }));
  expect(await screen.findByRole('heading', { name: 'Mis circuitos' })).toBeInTheDocument();
  expect(cuerpoDe(api, 'POST /auth/login')).toEqual({
    email: 'ana@ejemplo.com',
    password: 'secreta123',
  });
});

it('ingresar muestra el mensaje de credenciales inválidas', async () => {
  simularApi({
    ...sinSesion,
    'POST /auth/login': () =>
      errorApi(401, 'CREDENCIALES_INVALIDAS', 'El mail o la contraseña no son correctos.'),
  });
  abrir('/ingresar');
  await screen.findByRole('heading', { name: 'Ingresar' });
  escribir('Mail', 'ana@ejemplo.com');
  escribir('Contraseña', 'mala');
  fireEvent.click(screen.getByRole('button', { name: 'Ingresar' }));
  const aviso = await screen.findByRole('alert');
  expect(aviso).toHaveTextContent('El mail o la contraseña no son correctos.');
  await waitFor(() => expect(aviso).toHaveFocus());
  expect(screen.getByLabelText('Mail')).toHaveValue('ana@ejemplo.com');
});

it('registro valida nombre, mail y contraseña corta', async () => {
  simularApi(sinSesion);
  abrir('/registro');
  await screen.findByRole('heading', { name: 'Crear cuenta' });
  escribir('Mail', 'no-es-un-mail');
  escribir(/Contraseña/, '1234');
  fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }));
  expect(await screen.findByText('Ingresá tu nombre.')).toBeInTheDocument();
  expect(screen.getByText('Ingresá tu apellido.')).toBeInTheDocument();
  expect(screen.getByText(/mail válido/)).toBeInTheDocument();
  expect(screen.getByText(/al menos 8 caracteres/)).toBeInTheDocument();
});

it('registro envía los datos y abre el panel', async () => {
  const api = simularApi({ ...sinSesion, 'POST /auth/registro': () => json(201, sesionPrueba) });
  abrir('/registro');
  await screen.findByRole('heading', { name: 'Crear cuenta' });
  escribir('Nombre', 'Ana');
  escribir('Apellido', 'Prueba');
  escribir('Mail', 'ana@ejemplo.com');
  escribir(/Contraseña/, 'secreta123');
  fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }));
  expect(await screen.findByRole('heading', { name: 'Mis circuitos' })).toBeInTheDocument();
  expect(cuerpoDe(api, 'POST /auth/registro')).toEqual({
    nombre: 'Ana',
    apellido: 'Prueba',
    email: 'ana@ejemplo.com',
    password: 'secreta123',
  });
});

it('registro con un mail en uso avisa y ofrece ingresar', async () => {
  simularApi({
    ...sinSesion,
    'POST /auth/registro': () => errorApi(409, 'EMAIL_EN_USO', 'Ya hay una cuenta con ese mail.'),
  });
  abrir('/registro');
  await screen.findByRole('heading', { name: 'Crear cuenta' });
  escribir('Nombre', 'Ana');
  escribir('Apellido', 'Prueba');
  escribir('Mail', 'ana@ejemplo.com');
  escribir(/Contraseña/, 'secreta123');
  fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }));
  expect(await screen.findByText('Ya hay una cuenta con ese mail.')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Ingresar con ese mail' })).toHaveAttribute(
    'href',
    '/ingresar',
  );
});

it.each([['existe@ejemplo.com'], ['noexiste@ejemplo.com']])(
  'recuperar muestra siempre el mismo mensaje (%s)',
  async (mail) => {
    simularApi({ ...sinSesion, 'POST /auth/recuperar': () => json(204) });
    abrir('/recuperar');
    await screen.findByRole('heading', { name: 'Recuperar contraseña' });
    escribir('Mail', mail);
    fireEvent.click(screen.getByRole('button', { name: 'Enviar enlace' }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Si ese mail tiene una cuenta, te enviamos un enlace',
    );
  },
);

it('recuperar valida el mail', async () => {
  simularApi(sinSesion);
  abrir('/recuperar');
  await screen.findByRole('heading', { name: 'Recuperar contraseña' });
  fireEvent.click(screen.getByRole('button', { name: 'Enviar enlace' }));
  expect(await screen.findByText('Ingresá tu mail.')).toBeInTheDocument();
});

it('restablecer sin token pide otro enlace', async () => {
  simularApi(sinSesion);
  abrir('/restablecer');
  expect(await screen.findByText(/enlace no es válido/)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Pedir otro enlace' })).toBeInTheDocument();
});

it('restablecer valida la contraseña y envía el token del enlace', async () => {
  const api = simularApi({ ...sinSesion, 'POST /auth/restablecer': () => json(204) });
  abrir('/restablecer?token=abc123');
  await screen.findByRole('heading', { name: 'Contraseña nueva' });
  escribir(/Contraseña nueva/, 'corta');
  fireEvent.click(screen.getByRole('button', { name: 'Guardar contraseña' }));
  expect(await screen.findByText(/al menos 8 caracteres/)).toBeInTheDocument();
  escribir(/Contraseña nueva/, 'una-clave-larga');
  fireEvent.click(screen.getByRole('button', { name: 'Guardar contraseña' }));
  expect(await screen.findByText(/guardamos tu contraseña nueva/)).toBeInTheDocument();
  expect(cuerpoDe(api, 'POST /auth/restablecer')).toEqual({
    token: 'abc123',
    password: 'una-clave-larga',
  });
});

it('restablecer con un enlace vencido ofrece pedir otro', async () => {
  simularApi({
    ...sinSesion,
    'POST /auth/restablecer': () =>
      errorApi(410, 'ENLACE_VENCIDO', 'El enlace venció o ya se usó.'),
  });
  abrir('/restablecer?token=viejo');
  await screen.findByRole('heading', { name: 'Contraseña nueva' });
  escribir(/Contraseña nueva/, 'una-clave-larga');
  fireEvent.click(screen.getByRole('button', { name: 'Guardar contraseña' }));
  expect(await screen.findByText('El enlace venció o ya se usó.')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Pedir otro enlace' })).toHaveAttribute(
    'href',
    '/recuperar',
  );
});

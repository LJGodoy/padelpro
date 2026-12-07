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
  expect(await screen.findByText('Ingresá un mail válido.')).toBeInTheDocument();
  expect(screen.getByText('Es obligatorio.')).toBeInTheDocument();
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
  expect(await screen.findAllByText('Es obligatorio.')).toHaveLength(2); // nombre y apellido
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

const sesionDemo = {
  ...sesionPrueba,
  usuario: { ...sesionPrueba.usuario, demoHasta: '2026-12-08T20:30:00.000Z' },
};

it('Probar la demo crea la cuenta de ejemplo y abre el panel', async () => {
  const api = simularApi({ ...sinSesion, 'POST /demo': () => json(201, sesionDemo) });
  abrir('/');
  fireEvent.click(await screen.findByRole('button', { name: 'Probar la demo' }));
  expect(await screen.findByRole('heading', { name: 'Mis circuitos' })).toBeInTheDocument();
  expect(api.mock.calls.some(([u, i]) => u.endsWith('/demo') && i?.method === 'POST')).toBe(true);
  expect(screen.getByRole('note')).toHaveTextContent(
    'Estás en una demo. Los datos son de ejemplo y se borran el 08/12/2026 17:30.',
  );
});

it('Probar la demo muestra que está preparando y no se puede pulsar dos veces', async () => {
  let terminar!: () => void;
  const api = simularApi({
    ...sinSesion,
    'POST /demo': () =>
      new Promise<Response>((r) => {
        terminar = () => r(json(201, sesionDemo));
      }),
  });
  abrir('/ingresar');
  await screen.findByRole('heading', { name: 'Ingresar' });
  fireEvent.click(screen.getByRole('button', { name: 'Probar la demo' }));
  const boton = await screen.findByRole('button', { name: 'Preparando la demo…' });
  expect(boton).toBeDisabled();
  fireEvent.click(boton);
  terminar();
  await screen.findByRole('heading', { name: 'Mis circuitos' });
  expect(api.mock.calls.filter(([u]) => u.endsWith('/demo'))).toHaveLength(1);
});

it('Probar la demo muestra el aviso de demasiados intentos', async () => {
  simularApi({
    ...sinSesion,
    'POST /demo': () =>
      errorApi(429, 'DEMASIADAS_PETICIONES', 'Hiciste demasiados intentos. Esperá un rato.'),
  });
  abrir('/');
  fireEvent.click(await screen.findByRole('button', { name: 'Probar la demo' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Hiciste demasiados intentos.');
  expect(screen.getByRole('button', { name: 'Probar la demo' })).toBeEnabled();
});

it('el cartel de demo no aparece en una cuenta común', async () => {
  simularApi({ 'POST /auth/refresh': () => json(200, sesionPrueba) });
  abrir('/panel');
  await screen.findByRole('heading', { name: 'Mis circuitos' });
  expect(screen.queryByRole('note')).not.toBeInTheDocument();
});

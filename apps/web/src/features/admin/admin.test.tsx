import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { fijarSesion } from '../../api/cliente';
import { json, sesionPrueba, simularApi } from '../../pruebas-http';

// jsdom no implementa showModal ni close: se imitan con el atributo open y el evento close.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
});
beforeEach(() => fijarSesion(null));
afterEach(() => vi.unstubAllGlobals());

const admin = {
  ...sesionPrueba,
  usuario: { ...sesionPrueba.usuario, rol: 'ADMIN' as const },
};
const dueno = {
  id: '6f1c1b0e-0000-4000-8000-000000000060',
  nombre: 'Luis',
  apellido: 'Paz',
  email: 'luis@ejemplo.com',
  creadoEn: '2026-01-01T00:00:00.000Z',
  suspendidoEn: null,
};
const lista = (data: unknown[]) => json(200, { data, total: data.length, page: 1, pageSize: 20 });
const abrir = (ruta = '/admin') =>
  render(
    <MemoryRouter initialEntries={[ruta]}>
      <App />
    </MemoryRouter>,
  );

it('el admin ve las cuentas y suspende con confirmación', async () => {
  let suspendido: string | null = null;
  const api = simularApi({
    'POST /auth/refresh': () => json(200, admin),
    'GET /admin/duenos?page=1&pageSize=20': () => lista([{ ...dueno, suspendidoEn: suspendido }]),
    [`PUT /admin/duenos/${dueno.id}/suspension`]: () => {
      suspendido = '2026-12-01T00:00:00.000Z';
      return json(200, { ...dueno, suspendidoEn: suspendido });
    },
  });
  abrir();
  expect(await screen.findByRole('heading', { name: 'Luis Paz' })).toBeInTheDocument();
  expect(screen.getByText('Activa')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Suspender a Luis Paz' }));
  const dialogo = await screen.findByRole('dialog', { hidden: true });
  expect(
    within(dialogo).getByText(/se cierran sus sesiones y sus inscripciones abiertas/),
  ).toBeInTheDocument();
  fireEvent.click(within(dialogo).getByRole('button', { name: 'Suspender cuenta', hidden: true }));
  expect(await screen.findByText('Suspendida')).toBeInTheDocument();
  const llamada = api.mock.calls.find(([, init]) => init?.method === 'PUT')!;
  expect(JSON.parse(llamada[1]!.body as string)).toEqual({ suspendida: true });
  expect(screen.getByRole('button', { name: 'Reactivar a Luis Paz' })).toBeInTheDocument();
});

it('un dueño no accede a /admin ni pide la lista', async () => {
  const api = simularApi({ 'POST /auth/refresh': () => json(200, sesionPrueba) });
  abrir();
  expect(await screen.findByText('No tenés acceso a esta pantalla.')).toBeInTheDocument();
  expect(api.mock.calls.some(([url]) => url.includes('/admin/'))).toBe(false);
});

it('el panel muestra el enlace a Cuentas solo al admin', async () => {
  simularApi({
    'POST /auth/refresh': () => json(200, admin),
    'GET /circuitos': () => json(200, []),
  });
  abrir('/panel');
  expect(await screen.findByRole('link', { name: 'Cuentas de los dueños' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Jugadores' })).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument());
});

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { fijarSesion } from '../../api/cliente';
import { errorApi, json, sesionPrueba, simularApi } from '../../pruebas-http';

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
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const id = (n: number) => `6f1c1b0e-0000-4000-8000-${String(n).padStart(12, '0')}`;
const torneo = {
  id: id(40),
  circuitoId: id(10),
  complejoId: id(20),
  nombre: 'Copa Verano',
  tipo: 'MASCULINO',
  estado: 'INSCRIPCION_ABIERTA',
  cupoParejas: 3,
  parejasConfirmadas: 1,
  inscripcionCierraEn: '2099-01-05T18:00:00-03:00',
  codigoPublico: 'abc123',
  bannerId: null,
  jornadas: [{ inicio: '2099-01-10T19:00:00-03:00', fin: '2099-01-10T21:00:00-03:00' }],
  canchaIds: [id(30)],
  avisos: [],
};
const jugador = (n: number, nombre: string, apellido: string) => ({
  jugador: {
    id: id(n),
    nombre,
    apellido,
    dni: '30111222',
    sexo: 'MASCULINO',
    categoria: 6,
    telefono: `11 5550-010${n}`,
  },
  pago: n === 1,
});
const pareja = (n: number, estado: string, a: string, b: string) => ({
  id: id(50 + n),
  estado,
  origen: 'LINK',
  inscriptaEn: `2099-01-0${n}T10:00:00-03:00`,
  jugadores: [jugador(n * 2 - 1, `N${n}a`, a), jugador(n * 2, `N${n}b`, b)],
});
const parejas = [
  pareja(1, 'CONFIRMADA', 'Ruiz', 'Peralta'),
  pareja(2, 'ANOTADA', 'Sosa', 'Medina'),
  pareja(3, 'ANOTADA', 'Vera', 'Luna'),
];
const base = {
  'POST /auth/refresh': () => json(200, sesionPrueba),
  [`GET /torneos/${torneo.id}`]: () => json(200, torneo),
  [`GET /torneos/${torneo.id}/parejas`]: () => json(200, parejas),
};
const abrir = () =>
  render(
    <MemoryRouter initialEntries={[`/torneos/${torneo.id}/inscriptos`]}>
      <App />
    </MemoryRouter>,
  );

it('lista las parejas en orden de inscripción con teléfonos y el conteo del cupo', async () => {
  simularApi(base);
  abrir();
  await screen.findByText('1. Ruiz y Peralta');
  expect(screen.getByRole('status')).toHaveTextContent('1 confirmadas de 3');
  expect(screen.getAllByText(/^\d\. /).map((f) => f.textContent)).toEqual([
    '1. Ruiz y Peralta',
    '2. Sosa y Medina',
    '3. Vera y Luna',
  ]);
  expect(screen.getByRole('link', { name: '11 5550-0101' })).toHaveAttribute(
    'href',
    'tel:11 5550-0101',
  );
  expect(screen.getAllByText('Pagó')).toHaveLength(1);
});

it('confirma una pareja con un toque y actualiza el conteo', async () => {
  const api = simularApi({
    ...base,
    [`PUT /parejas/${parejas[1]!.id}/confirmacion`]: () =>
      json(200, { ...parejas[1], estado: 'CONFIRMADA' }),
  });
  abrir();
  fireEvent.click(await screen.findByRole('button', { name: 'Confirmar a Sosa y Medina' }));
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('2 confirmadas de 3'));
  const put = api.mock.calls.find(([, init]) => init?.method === 'PUT')!;
  expect(JSON.parse(put[1]!.body as string)).toEqual({ confirmada: true });
  expect(screen.getByRole('button', { name: 'Desmarcar a Sosa y Medina' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

it('con CUPO_COMPLETO muestra el mensaje junto a esa pareja y no la confirma', async () => {
  simularApi({
    ...base,
    [`PUT /parejas/${parejas[2]!.id}/confirmacion`]: () =>
      errorApi(409, 'CUPO_COMPLETO', 'El torneo ya tiene todas sus parejas confirmadas.'),
  });
  abrir();
  fireEvent.click(await screen.findByRole('button', { name: 'Confirmar a Vera y Luna' }));
  const alerta = await screen.findByRole('alert');
  expect(alerta).toHaveTextContent('El torneo ya tiene todas sus parejas confirmadas.');
  expect(within(alerta.closest('li')!).getByText(/Vera y Luna/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Confirmar a Vera y Luna' })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
});

it('cierra la inscripción tras confirmar y deja de ofrecer la acción', async () => {
  const api = simularApi({
    ...base,
    [`POST /torneos/${torneo.id}/cerrar-inscripcion`]: () =>
      json(200, { ...torneo, estado: 'INSCRIPCION_CERRADA' }),
  });
  abrir();
  fireEvent.click(await screen.findByRole('button', { name: 'Cerrar inscripción' }));
  expect(await screen.findByText('¿Cerrar la inscripción?')).toBeInTheDocument();
  expect(api.mock.calls.some(([u]) => u.endsWith('/cerrar-inscripcion'))).toBe(false);
  const dialogo = screen.getByRole('dialog', { hidden: true });
  fireEvent.click(
    within(dialogo).getByRole('button', { name: 'Cerrar inscripción', hidden: true }),
  );
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: 'Cerrar inscripción', hidden: true })).toBeNull(),
  );
  expect(
    api.mock.calls.some(([u, i]) => i?.method === 'POST' && u.endsWith('/cerrar-inscripcion')),
  ).toBe(true);
});

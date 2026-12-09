import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { fijarSesion } from '../../api/cliente';
import { json, sesionPrueba, simularApi } from '../../pruebas-http';

beforeEach(() => fijarSesion(null));
afterEach(() => vi.unstubAllGlobals());

const sesion = { 'POST /auth/refresh': () => json(200, sesionPrueba) };
const id = (n: number) => `6f1c1b0e-0000-4000-8000-${String(n).padStart(12, '0')}`;
const circuito = (n: number, nombre: string, tipo: string) => ({
  id: id(n),
  nombre,
  slug: nombre.toLowerCase(),
  tipo,
  tipoCategoria: 'PURA',
  valorCategoria: 6,
});
const apertura = circuito(10, 'Apertura', 'MASCULINO');
const clausura = circuito(11, 'Clausura', 'MIXTO');
const damas = circuito(12, 'Damas', 'FEMENINO');

const fila = (n: number, puesto: number, apellido: string, cambio: unknown = null) => ({
  jugadorId: id(100 + n),
  puesto,
  nombre: 'Ana',
  apellido,
  puntos: 100 - n,
  titulos: 1,
  finales: 2,
  cambio,
});
const filas = [
  fila(1, 1, 'Pérez', { sentido: 'ASCENDIDO', categoria: 6 }),
  fila(2, 2, 'Gómez'),
  fila(3, 3, 'López'),
  fila(4, 4, 'Sosa', { sentido: 'DESCENDIDO', categoria: 8 }),
];
const rankingDe = (anio: number) => ({ anio, anios: [2027, 2026], filas });

const abrir = (ruta: string) =>
  render(
    <MemoryRouter initialEntries={[ruta]}>
      <App />
    </MemoryRouter>,
  );

it('agrupa los circuitos por tipo, omite los grupos vacíos y muestra el primero', async () => {
  simularApi({
    ...sesion,
    'GET /circuitos': () => json(200, [clausura, apertura]),
    [`GET /circuitos/${apertura.id}/ranking`]: () => json(200, rankingDe(2027)),
  });
  abrir('/ranking');
  const nav = await screen.findByRole('navigation', { name: 'Circuitos' });
  expect(
    within(nav)
      .getAllByRole('heading')
      .map((h) => h.textContent),
  ).toEqual(['Masculino', 'Mixto']);
  expect(within(nav).getByRole('button', { name: /Apertura/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(await screen.findByRole('list', { name: 'Podio Apertura 2027' })).toBeInTheDocument();
});

it('?circuito elige el circuito y cambiar de circuito pide su ranking', async () => {
  const api = simularApi({
    ...sesion,
    'GET /circuitos': () => json(200, [apertura, damas]),
    [`GET /circuitos/${apertura.id}/ranking`]: () => json(200, rankingDe(2027)),
    [`GET /circuitos/${damas.id}/ranking`]: () =>
      json(200, { anio: 2027, anios: [2027], filas: [] }),
  });
  abrir(`/ranking?circuito=${damas.id}`);
  expect(await screen.findByText('Todavía no hay puntos en este ranking.')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Apertura/ }));
  expect(await screen.findByRole('list', { name: 'Podio Apertura 2027' })).toBeInTheDocument();
  expect(api).toHaveBeenCalledWith(
    expect.stringContaining(`/circuitos/${apertura.id}/ranking`),
    expect.anything(),
  );
});

it('el filtro de año vuelve a pedir el ranking de ese año', async () => {
  const api = simularApi({
    ...sesion,
    'GET /circuitos': () => json(200, [apertura]),
    [`GET /circuitos/${apertura.id}/ranking`]: () => json(200, rankingDe(2027)),
    [`GET /circuitos/${apertura.id}/ranking?anio=2026`]: () =>
      json(200, { ...rankingDe(2026), filas: [fila(9, 1, 'Vieja')] }),
  });
  abrir('/ranking');
  const anio = await screen.findByLabelText('Año');
  expect(anio).toHaveValue('2027');
  fireEvent.change(anio, { target: { value: '2026' } });
  expect(await screen.findByRole('button', { name: /Ana Vieja/ })).toBeInTheDocument();
  expect(api.mock.calls.map(([u]) => u)).toContain(
    `/api/v1/circuitos/${apertura.id}/ranking?anio=2026`,
  );
});

it('sin años no hay selector de año', async () => {
  simularApi({
    ...sesion,
    'GET /circuitos': () => json(200, [apertura]),
    [`GET /circuitos/${apertura.id}/ranking`]: () =>
      json(200, { anio: 2027, anios: [], filas: [] }),
  });
  abrir('/ranking');
  expect(await screen.findByText('Todavía no hay puntos en este ranking.')).toBeInTheDocument();
  expect(screen.queryByLabelText('Año')).not.toBeInTheDocument();
});

it('sin circuitos manda a crear uno', async () => {
  simularApi({ ...sesion, 'GET /circuitos': () => json(200, []) });
  abrir('/ranking');
  expect(await screen.findByText(/Todavía no tenés circuitos/)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Creá uno en Mis circuitos' })).toHaveAttribute(
    'href',
    '/panel',
  );
});

it('marca en rojo a quien cambió de categoría, con el texto del cambio', async () => {
  simularApi({
    ...sesion,
    'GET /circuitos': () => json(200, [apertura]),
    [`GET /circuitos/${apertura.id}/ranking`]: () => json(200, rankingDe(2027)),
  });
  abrir('/ranking');
  const podio = await screen.findByRole('list', { name: 'Podio Apertura 2027' });
  expect(within(podio).getByText('Ascendido a 6ta')).toBeInTheDocument();
  expect(within(podio).getByText('Ana Pérez')).toHaveClass('text-rojo-claro');
  const tabla = screen.getByRole('table');
  expect(within(tabla).getByText('Descendido a 8va')).toBeInTheDocument();
  expect(within(tabla).getByText('Ana Sosa')).toHaveClass('text-rojo');
  expect(within(podio).getByText('Ana Gómez')).not.toHaveClass('text-rojo-claro');
});

it('despliega los torneos de un jugador del podio y de la tabla con sus puntos', async () => {
  const api = simularApi({
    ...sesion,
    'GET /circuitos': () => json(200, [apertura]),
    [`GET /circuitos/${apertura.id}/ranking`]: () => json(200, rankingDe(2027)),
    [`GET /circuitos/${apertura.id}/ranking/${id(101)}?anio=2027`]: () =>
      json(200, {
        anio: 2027,
        nombre: 'Ana',
        apellido: 'Pérez',
        puntos: 90,
        torneos: [
          {
            nombre: 'Copa Verano',
            codigo: 'ABC',
            finalizadoEn: '2027-02-01T20:00:00-03:00',
            instancia: 'CAMPEON',
            puntos: 71,
          },
          {
            nombre: 'Copa Otoño',
            codigo: null,
            finalizadoEn: '2027-05-01T20:00:00-03:00',
            instancia: 'DIECISEISAVOS',
            puntos: 19,
          },
        ],
      }),
    [`GET /circuitos/${apertura.id}/ranking/${id(104)}?anio=2027`]: () =>
      json(200, { anio: 2027, nombre: 'Ana', apellido: 'Sosa', puntos: 96, torneos: [] }),
  });
  abrir('/ranking');
  const boton = await screen.findByRole('button', { name: /Ana Pérez/ });
  expect(boton).toHaveAttribute('aria-expanded', 'false');
  expect(api.mock.calls.some(([u]) => String(u).includes('/ranking/'))).toBe(false);
  fireEvent.click(boton);
  expect(boton).toHaveAttribute('aria-expanded', 'true');
  expect(await screen.findByText('Copa Verano')).toBeInTheDocument();
  expect(screen.getByText('Campeón')).toBeInTheDocument();
  expect(screen.getByText('16avos')).toBeInTheDocument();
  expect(screen.getByText('71 pts')).toBeInTheDocument();
  expect(screen.getByText('90 pts')).toBeInTheDocument(); // total
  fireEvent.click(boton);
  expect(screen.queryByText('Copa Verano')).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: /Ana Sosa/ }));
  await waitFor(() =>
    expect(screen.getByText('Sin torneos con puntos en 2027.')).toBeInTheDocument(),
  );
});

it('el menú del dueño tiene Ranking', async () => {
  simularApi({ ...sesion, 'GET /circuitos': () => json(200, [apertura]) });
  abrir('/panel');
  expect(await screen.findByRole('link', { name: 'Ranking' })).toHaveAttribute('href', '/ranking');
});

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { fijarSesion } from '../../api/cliente';
import { json, sesionPrueba, simularApi } from '../../pruebas-http';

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
const complejo = {
  id: id(20),
  nombre: 'Club Norte',
  direccion: 'Calle 1',
  canchas: [{ id: id(30), nombre: 'Cancha 1' }],
};
const pareja = (n: number, a: string, b: string) => ({
  id: id(50 + n),
  jugadores: [
    { nombre: `N${n}`, apellido: a },
    { nombre: `M${n}`, apellido: b },
  ],
});
const partido = (n: number, hora: string, extra: object = {}) => ({
  id: id(60 + n),
  numero: n,
  zona: 'A',
  ronda: null,
  pareja1: pareja(1, 'Ruiz', 'Peralta'),
  pareja2: pareja(2, 'Sosa', 'Medina'),
  origen1: null,
  origen2: null,
  complejo: 'Club Norte',
  cancha: 'Cancha 1',
  canchaId: id(30),
  inicio: `2099-01-10T${hora}:00-03:00`,
  resultado: null,
  ganador: null,
  sets: [],
  ...extra,
});
const item = (nombre: string, p: ReturnType<typeof partido>, estado = 'EN_JUEGO') => ({
  torneo: { id: id(40), nombre, estado },
  partido: p,
});
const agenda = [item('Copa Verano', partido(2, '20:30')), item('Copa Otoño', partido(1, '19:00'))];
const url = `GET /agenda?complejoId=${id(20)}&fecha=2099-01-10`;
const abrir = () =>
  render(
    <MemoryRouter initialEntries={['/agenda']}>
      <App />
    </MemoryRouter>,
  );
const elegirDia = async () => {
  fireEvent.change(await screen.findByLabelText('Día'), { target: { value: '2099-01-10' } });
};

it('lista los partidos del día por horario, con el torneo, y carga un resultado desde ahí', async () => {
  let guardado = false;
  const f = simularApi({
    'POST /auth/refresh': () => json(200, sesionPrueba),
    'GET /complejos': () => json(200, [complejo]),
    [url]: () =>
      json(
        200,
        guardado
          ? [
              item(
                'Copa Otoño',
                partido(1, '19:00', {
                  resultado: 'NORMAL',
                  ganador: 1,
                  sets: [
                    { games1: 6, games2: 0 },
                    { games1: 6, games2: 1 },
                  ],
                }),
              ),
              agenda[0],
            ]
          : agenda,
      ),
    [`PUT /partidos/${id(61)}/resultado`]: () => {
      guardado = true;
      return json(200, {
        zonas: [],
        partidos: [],
        avisos: [{ codigo: 'PARTIDOS_SUPERPUESTOS', mensaje: 'Ruiz juega dos partidos a la vez.' }],
        desactualizado: false,
        torneosAfectados: [],
        canchas: [],
      });
    },
  });
  abrir();
  await elegirDia();
  await screen.findByText('Copa Otoño · Partido 1');
  // El menú de navegación también es una lista: se mira solo la de la pantalla.
  const filas = within(screen.getByRole('main')).getAllByRole('listitem');
  expect(filas[0]).toHaveTextContent('Copa Otoño');
  expect(filas[1]).toHaveTextContent('Copa Verano');
  fireEvent.click(screen.getByRole('button', { name: 'Cargar resultado del partido 1' }));
  const d = document.querySelector<HTMLElement>('dialog[open]')!;
  const poner = (n: number, a: string, b: string) => {
    fireEvent.change(within(d).getByLabelText(`Set ${n}, games de Ruiz y Peralta`), {
      target: { value: a },
    });
    fireEvent.change(within(d).getByLabelText(`Set ${n}, games de Sosa y Medina`), {
      target: { value: b },
    });
  };
  poner(1, '6', '0');
  poner(2, '6', '1');
  fireEvent.click(within(d).getByRole('button', { name: 'Guardar resultado' }));
  await screen.findByText('Ruiz juega dos partidos a la vez.');
  await screen.findByText('6-0 6-1');
  expect(f).toHaveBeenCalledWith(
    `/api/v1/partidos/${id(61)}/resultado`,
    expect.objectContaining({ method: 'PUT' }),
  );
});

it('no ofrece cargar resultados en torneos que no están en juego', async () => {
  simularApi({
    'POST /auth/refresh': () => json(200, sesionPrueba),
    'GET /complejos': () => json(200, [complejo]),
    [url]: () => json(200, [item('Copa Verano', partido(1, '19:00'), 'FINALIZADO')]),
  });
  abrir();
  await elegirDia();
  await screen.findByText('Copa Verano · Partido 1');
  await waitFor(() => expect(screen.queryByRole('button', { name: /resultado/ })).toBeNull());
});

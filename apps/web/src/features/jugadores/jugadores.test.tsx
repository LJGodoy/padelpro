import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { fijarSesion } from '../../api/cliente';
import { json, sesionPrueba, simularApi } from '../../pruebas-http';

beforeEach(() => fijarSesion(null));
afterEach(() => vi.unstubAllGlobals());

const sesion = { 'POST /auth/refresh': () => json(200, sesionPrueba) };
const jugador = {
  id: '6f1c1b0e-0000-4000-8000-000000000050',
  nombre: 'Marta',
  apellido: 'Gómez',
  dni: '30123456',
  sexo: 'FEMENINO',
  categoria: 6,
  telefono: '1155550000',
};
const pagina = (data: unknown[], total = data.length) =>
  json(200, { data, total, page: 1, pageSize: 20 });
const abrir = () =>
  render(
    <MemoryRouter initialEntries={['/jugadores']}>
      <App />
    </MemoryRouter>,
  );

it('lista los jugadores y busca por texto', async () => {
  const api = simularApi({
    ...sesion,
    'GET /jugadores?page=1&pageSize=20': () => pagina([jugador]),
    'GET /jugadores?page=1&pageSize=20&buscar=Gomez': () => pagina([]),
  });
  abrir();
  expect(await screen.findByRole('heading', { name: 'Marta Gómez' })).toBeInTheDocument();
  expect(screen.getByText(/DNI 30123456 · 6ta/)).toBeInTheDocument();
  expect(screen.getByText(/no modifica los torneos ya jugados/)).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText(/Buscar por/), { target: { value: ' Gomez ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Buscar' }));
  expect(await screen.findByText('No encontramos jugadores con esa búsqueda.')).toBeInTheDocument();
  expect(api).toHaveBeenCalledWith(
    '/api/v1/jugadores?page=1&pageSize=20&buscar=Gomez',
    expect.anything(),
  );
});

it('edita un jugador y manda los datos al contrato', async () => {
  const api = simularApi({
    ...sesion,
    'GET /jugadores?page=1&pageSize=20': () => pagina([jugador]),
    [`PATCH /jugadores/${jugador.id}`]: () => json(200, { ...jugador, categoria: 5 }),
  });
  abrir();
  fireEvent.click(await screen.findByRole('button', { name: 'Editar a Marta Gómez' }));
  fireEvent.change(screen.getByLabelText('Categoría'), { target: { value: '5' } });
  fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
  await waitFor(() => expect(screen.queryByRole('form')).not.toBeInTheDocument());
  const llamada = api.mock.calls.find(([, init]) => init?.method === 'PATCH')!;
  expect(JSON.parse(llamada[1]!.body as string)).toEqual({
    nombre: 'Marta',
    apellido: 'Gómez',
    sexo: 'FEMENINO',
    categoria: 5,
    telefono: '1155550000',
  });
});

it('muestra el historial de categorías', async () => {
  simularApi({
    ...sesion,
    'GET /jugadores?page=1&pageSize=20': () => pagina([jugador]),
    [`GET /jugadores/${jugador.id}/categorias`]: () =>
      json(200, [
        {
          categoriaAnterior: 7,
          categoriaNueva: 6,
          cambiadaEn: '2026-03-10T12:00:00.000Z',
          cambiadaPor: 'Ana Prueba',
        },
      ]),
  });
  abrir();
  fireEvent.click(await screen.findByRole('button', { name: 'Ver historial de Marta Gómez' }));
  expect(await screen.findByText(/de 7ma a 6ta \(Ana Prueba\)/)).toBeInTheDocument();
});

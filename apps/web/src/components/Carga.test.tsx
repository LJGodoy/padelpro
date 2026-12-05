import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { Carga } from './Carga';

const base = { isPending: false, isError: false, isFetching: false, refetch: vi.fn() };

it('cargando: avisa que está cargando', () => {
  render(
    <Carga consulta={{ ...base, isPending: true, data: undefined }} vacio="Nada.">
      {() => <p>datos</p>}
    </Carga>,
  );
  expect(screen.getByRole('status')).toHaveTextContent('Cargando…');
});

it('vacío: muestra el mensaje y no los datos', () => {
  render(
    <Carga consulta={{ ...base, data: [] as string[] }} vacio="Todavía no hay parejas.">
      {() => <p>datos</p>}
    </Carga>,
  );
  expect(screen.getByText('Todavía no hay parejas.')).toBeInTheDocument();
  expect(screen.queryByText('datos')).not.toBeInTheDocument();
});

it('con error: ofrece reintentar y lo pide a la consulta', () => {
  const refetch = vi.fn();
  render(
    <Carga consulta={{ ...base, isError: true, data: undefined, refetch }} vacio="Nada.">
      {() => <p>datos</p>}
    </Carga>,
  );
  expect(screen.getByRole('alert')).toHaveTextContent('No pudimos cargar los datos.');
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
  expect(refetch).toHaveBeenCalledOnce();
});

it('reintentando: el botón queda desactivado', () => {
  render(
    <Carga consulta={{ ...base, isError: true, isFetching: true, data: undefined }} vacio="Nada.">
      {() => <p>datos</p>}
    </Carga>,
  );
  expect(screen.getByRole('button', { name: 'Reintentando…' })).toBeDisabled();
});

it('con datos: los entrega a quien los dibuja', () => {
  render(
    <Carga consulta={{ ...base, data: ['Ruiz y Peralta'] }} vacio="Nada.">
      {(parejas) => <p>{parejas[0]}</p>}
    </Carga>,
  );
  expect(screen.getByText('Ruiz y Peralta')).toBeInTheDocument();
});

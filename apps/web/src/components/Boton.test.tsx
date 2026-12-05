import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { Boton } from './Boton';

it('mientras envía queda desactivado y no repite el clic', () => {
  const alTocar = vi.fn();
  render(
    <Boton enviando onClick={alTocar}>
      Guardar
    </Boton>,
  );
  const boton = screen.getByRole('button', { name: 'Enviando…' });
  expect(boton).toBeDisabled();
  fireEvent.click(boton);
  expect(alTocar).not.toHaveBeenCalled();
});

it('activo, avisa el clic', () => {
  const alTocar = vi.fn();
  render(<Boton onClick={alTocar}>Guardar</Boton>);
  fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
  expect(alTocar).toHaveBeenCalledOnce();
});

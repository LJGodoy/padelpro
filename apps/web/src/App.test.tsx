import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
import { App } from './App';
import { errorApi, simularApi } from './pruebas-http';

afterEach(() => vi.unstubAllGlobals());

it('la portada muestra el nombre del sistema y los accesos', () => {
  simularApi({ 'POST /auth/refresh': () => errorApi(401, 'NO_AUTENTICADO', 'No hay sesión.') });
  render(
    <MemoryRouter>
      <App />
    </MemoryRouter>,
  );
  expect(screen.getByRole('heading', { name: 'PadelPro' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Ingresar' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Crear cuenta' })).toBeInTheDocument();
});

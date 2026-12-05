import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { App } from './App';

it('muestra el nombre del sistema', () => {
  render(<App />);
  expect(screen.getByRole('heading', { name: 'PadelPro' })).toBeInTheDocument();
});

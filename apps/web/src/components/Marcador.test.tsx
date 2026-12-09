import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { Marcador } from './Marcador';

it('jugado: el ganador va en negrita y con la pelota, el otro no', () => {
  render(
    <Marcador
      parejaA="Ruiz y Peralta"
      parejaB="Sosa y Medina"
      resultado={{ ganador: 'b', puntosA: [4, 6, 3], puntosB: [6, 2, 6] }}
    />,
  );
  expect(screen.getByText('Sosa y Medina').parentElement).toHaveClass('font-bold');
  expect(screen.getByText('Ruiz y Peralta').parentElement).not.toHaveClass('font-bold');
  expect(screen.getAllByRole('img', { name: 'Ganadora' })).toHaveLength(1);
  expect(screen.getByText('Sosa y Medina').parentElement).toContainElement(
    screen.getByRole('img', { name: 'Ganadora' }),
  );
});

it('sin jugar: muestra día, hora y cancha, y el complejo si hay varios', () => {
  render(
    <Marcador
      parejaA="Paz y Soto"
      parejaB="Ibarra y Cruz"
      programa={{ dia: 'Sáb', hora: '18:00', cancha: 'Cancha 2', complejo: 'Los Aromos' }}
    />,
  );
  expect(screen.getByText('Sáb')).toBeInTheDocument();
  expect(screen.getByText('18:00')).toBeInTheDocument();
  expect(screen.getByText('Cancha 2')).toBeInTheDocument();
  expect(screen.getByText(', Los Aromos')).toBeInTheDocument();
  expect(screen.queryByRole('img')).not.toBeInTheDocument();
});

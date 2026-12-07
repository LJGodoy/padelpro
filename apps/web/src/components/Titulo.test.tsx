import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Titulo, useTitulo } from './Titulo';

function Pagina() {
  useTitulo('Ingresar');
  return <h1 tabIndex={-1}>Ingresar</h1>;
}

describe('useTitulo', () => {
  it('pone el título de la pestaña y el foco en el h1', () => {
    render(<Pagina />);
    expect(document.title).toBe('Ingresar · PadelPro');
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus();
  });

  it('no le saca el foco a un campo que ya lo tiene', () => {
    render(<input aria-label="dni" autoFocus />);
    render(<Titulo texto="Otra" />);
    expect(document.title).toBe('Otra · PadelPro');
    expect(screen.getByLabelText('dni')).toHaveFocus();
  });
});

import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, expect, it, vi } from 'vitest';
import { Dialogo } from './Dialogo';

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

function armar(extra: { abierto?: boolean; enviando?: boolean } = {}) {
  const alConfirmar = vi.fn();
  const alCancelar = vi.fn();
  render(
    <Dialogo
      abierto={extra.abierto ?? true}
      enviando={extra.enviando}
      titulo="¿Borrar el torneo?"
      textoConfirmar="Borrar torneo"
      onConfirmar={alConfirmar}
      onCancelar={alCancelar}
    >
      Se pierden las parejas inscriptas.
    </Dialogo>,
  );
  return { alConfirmar, alCancelar };
}

it('abierto, muestra el título y qué se pierde, y confirma o cancela', () => {
  const { alConfirmar, alCancelar } = armar();
  const dialogo = screen.getByRole('dialog', { name: '¿Borrar el torneo?' });
  expect(dialogo).toHaveTextContent('Se pierden las parejas inscriptas.');
  fireEvent.click(screen.getByRole('button', { name: 'Borrar torneo' }));
  expect(alConfirmar).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
  expect(alCancelar).toHaveBeenCalledOnce();
});

it('cerrado, no se muestra', () => {
  armar({ abierto: false });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('Esc (cierre nativo) avisa que se canceló', () => {
  const { alCancelar } = armar();
  fireEvent(screen.getByRole('dialog'), new Event('close'));
  expect(alCancelar).toHaveBeenCalledOnce();
});

it('mientras envía no se puede cancelar con Esc ni con el botón', () => {
  armar({ enviando: true });
  const esc = new Event('cancel', { cancelable: true });
  screen.getByRole('dialog').dispatchEvent(esc);
  expect(esc.defaultPrevented).toBe(true);
  expect(screen.getByRole('button', { name: 'Cancelar' })).toBeDisabled();
});

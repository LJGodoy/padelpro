import { ErrorApi } from '../../common/error-api';
import { estadoConfirmado } from './cupo';

const codigoDe = (f: () => unknown): string | undefined => {
  try {
    f();
  } catch (e) {
    return e instanceof ErrorApi ? e.codigo : 'OTRO';
  }
  return undefined;
};

describe('confirmación y cupo (RF-16, RF-30)', () => {
  it('confirma si queda un lugar', () => {
    expect(estadoConfirmado('ANOTADA', true, 1)).toBe('CONFIRMADA');
  });

  it('con el cupo completo responde CUPO_COMPLETO', () => {
    expect(codigoDe(() => estadoConfirmado('ANOTADA', true, 0))).toBe('CUPO_COMPLETO');
  });

  it('desmarcar deja la pareja anotada, aunque no haya lugar', () => {
    expect(estadoConfirmado('CONFIRMADA', false, 0)).toBe('ANOTADA');
  });

  it('repetir el pedido no cambia nada, ni con el cupo completo (EC-28)', () => {
    expect(estadoConfirmado('CONFIRMADA', true, 0)).toBe('CONFIRMADA');
    expect(estadoConfirmado('ANOTADA', false, 0)).toBe('ANOTADA');
  });

  it.each(['RETIRADA', 'ANULADA'] as const)('una pareja %s responde ESTADO_INVALIDO', (estado) => {
    expect(codigoDe(() => estadoConfirmado(estado, true, 5))).toBe('ESTADO_INVALIDO');
    expect(codigoDe(() => estadoConfirmado(estado, false, 5))).toBe('ESTADO_INVALIDO');
  });
});

import { ErrorApi } from '../../common/error-api';
import { estadoCargada, estadoConfirmado, estadoDeBaja } from './cupo';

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

describe('carga manual (CU-09)', () => {
  it('confirmada si queda lugar, anotada si el cupo está completo', () => {
    expect(estadoCargada(1)).toBe('CONFIRMADA');
    expect(estadoCargada(0)).toBe('ANOTADA');
  });
});

describe('baja antes de empezar (RF-18)', () => {
  it.each(['ANOTADA', 'CONFIRMADA', 'ANULADA'] as const)('una pareja %s queda ANULADA', (e) => {
    expect(estadoDeBaja(e)).toBe('ANULADA');
  });
  it('una pareja RETIRADA responde ESTADO_INVALIDO', () => {
    expect(codigoDe(() => estadoDeBaja('RETIRADA'))).toBe('ESTADO_INVALIDO');
  });
});

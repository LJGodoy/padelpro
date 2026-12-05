import type { TipoTorneo } from '@padelpro/shared';
import { incumplimiento, type CircuitoParaElegir, type JugadorParaElegir } from './elegibilidad';

const pura = (valorCategoria: number): CircuitoParaElegir => ({
  tipoCategoria: 'PURA',
  valorCategoria,
});
const suma = (valorCategoria: number): CircuitoParaElegir => ({
  tipoCategoria: 'SUMA',
  valorCategoria,
});
const hombre = (categoria: number): JugadorParaElegir => ({ sexo: 'MASCULINO', categoria });
const mujer = (categoria: number): JugadorParaElegir => ({ sexo: 'FEMENINO', categoria });

const elegir = (
  circuito: CircuitoParaElegir,
  tipo: TipoTorneo,
  a: JugadorParaElegir,
  b: JugadorParaElegir,
): string | null => incumplimiento(circuito, tipo, [a, b])?.regla ?? null;

// Los ocho ejemplos de la tabla de SDD 4.1, uno por fila.
describe('elegibilidad (SDD 4.1)', () => {
  it('RN-09: 7ma masculino, hombre de 8va y hombre de 7ma: puede', () => {
    expect(elegir(pura(7), 'MASCULINO', hombre(8), hombre(7))).toBeNull();
  });

  it('RN-09: 7ma masculino, hombre de 7ma y hombre de 6ta: no puede', () => {
    expect(incumplimiento(pura(7), 'MASCULINO', [hombre(7), hombre(6)])).toEqual({
      regla: 'RN-09',
      jugador: 1,
    });
  });

  it('RN-05: 7ma masculino, hombre de 7ma y mujer de 5ta: puede', () => {
    expect(elegir(pura(7), 'MASCULINO', hombre(7), mujer(5))).toBeNull();
  });

  it('RN-05: 7ma masculino, hombre de 7ma y mujer de 4ta: no puede', () => {
    expect(incumplimiento(pura(7), 'MASCULINO', [hombre(7), mujer(4)])).toEqual({
      regla: 'RN-05',
      jugador: 1,
    });
  });

  it('RN-10: 7ma mixto, hombre de 7ma y mujer de 5ta: no puede (sin hándicap)', () => {
    expect(incumplimiento(pura(7), 'MIXTO', [hombre(7), mujer(5)])).toEqual({
      regla: 'RN-10',
      jugador: 1,
    });
  });

  it('RN-13: 7ma femenino, mujer de 7ma y hombre de 7ma: no puede', () => {
    expect(incumplimiento(pura(7), 'FEMENINO', [mujer(7), hombre(7)])).toEqual({
      regla: 'RN-13',
      jugador: 1,
    });
  });

  it('RN-03: suma 9 masculino, hombre de 6ta y hombre de 3ra: puede', () => {
    expect(elegir(suma(9), 'MASCULINO', hombre(6), hombre(3))).toBeNull();
  });

  it('RN-03 y RN-06: suma 9 masculino, hombre de 4ta y mujer de 4ta: no puede (sin hándicap)', () => {
    expect(elegir(suma(9), 'MASCULINO', hombre(4), mujer(4))).toBe('RN-03');
  });
});

describe('elegibilidad: otros casos de las reglas', () => {
  it('RN-10: un torneo mixto no acepta dos hombres ni dos mujeres', () => {
    expect(elegir(pura(7), 'MIXTO', hombre(7), hombre(7))).toBe('RN-10');
    expect(elegir(pura(7), 'MIXTO', mujer(7), mujer(7))).toBe('RN-10');
    expect(elegir(pura(7), 'MIXTO', mujer(7), hombre(8))).toBeNull();
  });

  it('RN-13: un torneo femenino acepta dos mujeres', () => {
    expect(elegir(pura(7), 'FEMENINO', mujer(7), mujer(8))).toBeNull();
    expect(elegir(pura(7), 'FEMENINO', mujer(6), mujer(8))).toBe('RN-09');
  });

  it('RN-03: en suma alcanza con igualar el valor (4ta + 5ta, 5ta + 6ta en suma 9)', () => {
    expect(elegir(suma(9), 'MIXTO', hombre(4), mujer(5))).toBeNull();
    expect(elegir(suma(9), 'FEMENINO', mujer(5), mujer(6))).toBeNull();
    expect(elegir(suma(9), 'MASCULINO', hombre(4), hombre(4))).toBe('RN-03');
  });

  it('RN-06: en suma la mujer cuenta con su categoría real, también en un torneo masculino', () => {
    expect(elegir(suma(10), 'MASCULINO', hombre(5), mujer(5))).toBeNull();
    expect(elegir(suma(10), 'MASCULINO', hombre(5), mujer(4))).toBe('RN-03');
  });

  it('RN-05: el hándicap también cubre a dos mujeres en un torneo masculino', () => {
    expect(elegir(pura(7), 'MASCULINO', mujer(5), mujer(6))).toBeNull();
  });
});

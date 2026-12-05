import { aIsoArgentina, formatearArgentina } from '@padelpro/shared';

// La utilidad vive en packages/shared (la usa también la web); se prueba acá porque shared no tiene Jest.
describe('fechas (ADR-14, EC-34)', () => {
  it('convierte UTC a ISO con -03:00', () => {
    expect(aIsoArgentina(new Date('2026-12-12T22:00:00Z'))).toBe('2026-12-12T19:00:00-03:00');
  });

  it('cerca de la medianoche cambia de día según la hora argentina', () => {
    // 02:59 UTC = 23:59 del día anterior en Argentina; 03:00 UTC = 00:00 del día.
    expect(aIsoArgentina(new Date('2026-12-13T02:59:59Z'))).toBe('2026-12-12T23:59:59-03:00');
    expect(aIsoArgentina(new Date('2026-12-13T03:00:00Z'))).toBe('2026-12-13T00:00:00-03:00');
    expect(formatearArgentina(new Date('2026-12-13T02:59:00Z'))).toBe('12/12/2026 23:59');
    expect(formatearArgentina(new Date('2026-12-13T03:00:00Z'))).toBe('13/12/2026 00:00');
  });

  it('cruza el fin de año y mantiene la medianoche como 00', () => {
    expect(aIsoArgentina(new Date('2027-01-01T02:30:00Z'))).toBe('2026-12-31T23:30:00-03:00');
    expect(formatearArgentina(new Date('2027-01-01T03:00:00Z'))).toBe('01/01/2027 00:00');
  });

  it('el resultado vuelve a la misma fecha, sin milisegundos', () => {
    const f = new Date('2026-12-12T22:00:00.789Z');
    expect(new Date(aIsoArgentina(f)).getTime()).toBe(Math.floor(f.getTime() / 1000) * 1000);
  });

  it('rechaza una fecha inválida', () => {
    expect(() => aIsoArgentina(new Date('x'))).toThrow(RangeError);
  });
});

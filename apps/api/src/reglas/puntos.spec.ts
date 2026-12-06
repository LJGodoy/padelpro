import { instanciaDeLlave, instanciaZonaUnica, puntosDePareja, PUNTOS } from './puntos';

const jugo = { descalificada: false, partidosJugados: 3 };

describe('puntos del ranking (SDD 4.8)', () => {
  it('tabla de instancias', () => {
    expect(PUNTOS).toEqual({
      CAMPEON: 1000,
      FINALISTA: 800,
      SEMIFINAL: 600,
      CUARTOS: 400,
      OCTAVOS: 200,
      DIECISEISAVOS: 150,
      ZONA: 100,
    });
  });

  it('instancia donde se pierde según parejas en la ronda', () => {
    expect([2, 4, 8, 16, 32].map((n) => puntosDePareja(instanciaDeLlave(n), jugo))).toEqual([
      800, 600, 400, 200, 150,
    ]);
    expect(() => instanciaDeLlave(6)).toThrow(RangeError);
  });

  it('zona única: 1ro campeón, 2do finalista, el resto 100', () => {
    expect([1, 2, 3, 4, 5].map((p) => puntosDePareja(instanciaZonaUnica(p), jugo))).toEqual([
      1000, 800, 100, 100, 100,
    ]);
  });

  it('eliminado en la zona suma 100', () => {
    expect(puntosDePareja('ZONA', jugo)).toBe(100);
  });

  it('descalificada o sin partidos no suma', () => {
    expect(puntosDePareja('ZONA', { descalificada: true, partidosJugados: 2 })).toBe(0);
    expect(puntosDePareja('ZONA', { descalificada: false, partidosJugados: 0 })).toBe(0);
  });
});

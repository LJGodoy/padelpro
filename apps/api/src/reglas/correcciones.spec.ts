import {
  afectadosEnLlave,
  afectadosEnZonaDe4,
  cambiosEnLlave,
  ganadorPorBaja,
} from './correcciones';

describe('correcciones (SDD 4.7)', () => {
  const segundaRonda = [
    { id: 'ganadores', conResultado: true },
    { id: 'perdedores', conResultado: false },
  ];

  it('zona de 4: si cambia quién juega la 2da ronda, se borran sus resultados', () => {
    expect(afectadosEnZonaDe4('p1', 'p4', segundaRonda)).toEqual(['ganadores']);
    expect(afectadosEnZonaDe4('p1', 'p1', segundaRonda)).toEqual([]);
  });

  const conResultados = [
    { id: 'c1', conResultado: true },
    { id: 'c2', conResultado: false },
  ];

  it('llave sin resultados: se vuelve a armar', () => {
    const sin = conResultados.map((p) => ({ ...p, conResultado: false }));
    expect(cambiosEnLlave(['a', 'b'], ['a', 'b'], sin)).toEqual({ rearmar: true, borrar: [] });
    expect(cambiosEnLlave(['a', 'b'], ['a', 'c'], sin)).toEqual({ rearmar: true, borrar: [] });
  });

  it('llave con resultados: mismas parejas, mismos cruces; otras, se arma de nuevo y se borra todo', () => {
    expect(cambiosEnLlave(['a', 'b'], ['b', 'a'], conResultados)).toEqual({
      rearmar: false,
      borrar: [],
    });
    expect(cambiosEnLlave(['a', 'b'], ['a', 'c'], conResultados)).toEqual({
      rearmar: true,
      borrar: ['c1'],
    });
  });

  // Llave de 8: cuartos q1..q4, semis s1 (q1, q2) y s2 (q3, q4), final f.
  const llave = [
    { id: 'q1', fuentes: [], conResultado: true },
    { id: 'q2', fuentes: [], conResultado: true },
    { id: 'q3', fuentes: [], conResultado: true },
    { id: 'q4', fuentes: [], conResultado: false },
    { id: 's1', fuentes: ['q1', 'q2'], conResultado: true },
    { id: 's2', fuentes: ['q3', 'q4'], conResultado: false },
    { id: 'f', fuentes: ['s1', 's2'], conResultado: false },
  ];

  it('corrección en la llave: si cambia el ganador, caen las rondas siguientes que dependían de él', () => {
    expect(afectadosEnLlave('q2', 'x', 'y', llave)).toEqual(['s1']);
    expect(afectadosEnLlave('q2', 'x', 'x', llave)).toEqual([]);
    expect(afectadosEnLlave('q3', 'x', 'y', llave)).toEqual([]);
    const conFinal = llave.map((p) => ({ ...p, conResultado: true }));
    expect(afectadosEnLlave('q1', 'x', 'y', conFinal)).toEqual(['s1', 'f']);
    expect(afectadosEnLlave('f', 'x', 'y', conFinal)).toEqual([]);
  });

  it('baja: pierde por W.O.; si se cruzan dos, avanza la que figura primera', () => {
    const bajas = new Set(['r', 's']);
    expect(ganadorPorBaja('r', 'b', bajas)).toBe('b');
    expect(ganadorPorBaja('a', 'r', bajas)).toBe('a');
    expect(ganadorPorBaja('s', 'r', bajas)).toBe('s');
    expect(ganadorPorBaja('a', 'b', bajas)).toBeNull();
  });
});

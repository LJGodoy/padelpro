import {
  resultadoAbandono,
  resultadoDeSets,
  resultadoWO,
  setValido,
  type SetJugado,
} from './resultados';

describe('set válido (SDD 4.3)', () => {
  it.each<SetJugado>([
    [6, 0],
    [6, 4],
    [4, 6],
    [7, 5],
    [5, 7],
    [7, 6],
    [6, 7],
  ])('%j sí', (a, b) => {
    expect(setValido([a, b])).toBe(true);
  });
  it.each<SetJugado>([
    [6, 5],
    [5, 5],
    [7, 4],
    [7, 7],
    [8, 6],
    [6, 6],
    [0, 0],
    [6, -1],
  ])('%j no', (a, b) => {
    expect(setValido([a, b])).toBe(false);
  });
});

describe('resultado de un partido', () => {
  it('gana quien llega a 2 sets, con games', () => {
    const r = resultadoDeSets([
      [6, 4],
      [3, 6],
      [7, 6],
    ]);
    expect(r).toMatchObject({
      tipo: 'NORMAL',
      ganador: 'A',
      setsA: 2,
      setsB: 1,
      gamesA: 16,
      gamesB: 16,
    });
  });
  it('gana B en dos sets', () => {
    expect(
      resultadoDeSets([
        [1, 6],
        [5, 7],
      ]),
    ).toMatchObject({ ganador: 'B', setsA: 0, setsB: 2 });
  });
  it('rechaza sets de más, faltantes e inválidos', () => {
    expect(
      resultadoDeSets([
        [6, 0],
        [6, 0],
        [6, 0],
      ]),
    ).toBeNull();
    expect(resultadoDeSets([[6, 0]])).toBeNull();
    expect(
      resultadoDeSets([
        [6, 0],
        [1, 6],
      ]),
    ).toBeNull();
    expect(
      resultadoDeSets([
        [6, 0],
        [6, 5],
      ]),
    ).toBeNull();
  });
});

describe('W.O.', () => {
  it('se guarda 6-0 y 6-0', () => {
    expect(resultadoWO('A')).toMatchObject({
      tipo: 'WO',
      ganador: 'A',
      sets: [
        [6, 0],
        [6, 0],
      ],
      gamesA: 12,
      gamesB: 0,
    });
    expect(resultadoWO('B')).toMatchObject({
      ganador: 'B',
      sets: [
        [0, 6],
        [0, 6],
      ],
      gamesB: 12,
    });
  });
});

describe('abandono', () => {
  it('ejemplo del SDD: quien abandona ganó 6-4 y perdía 2-3', () => {
    const r = resultadoAbandono([[6, 4]], [2, 3], 'A');
    expect(r).toMatchObject({
      tipo: 'ABANDONO',
      ganador: 'B',
      sets: [
        [6, 4],
        [2, 6],
        [0, 6],
      ],
    });
  });
  it('lo mismo si abandona B', () => {
    expect(resultadoAbandono([[4, 6]], [3, 2], 'B')?.sets).toEqual([
      [4, 6],
      [6, 2],
      [6, 0],
    ]);
  });
  it.each([
    [5, 7],
    [6, 7],
  ])('quien abandona tenía %i: el rival sube a 7', (propio, rival) => {
    expect(resultadoAbandono([[6, 4]], [propio, 5], 'A')?.sets[1]).toEqual([propio, rival]);
  });
  it('en el primer set faltan dos sets más para el rival: el cortado y uno 0-6', () => {
    expect(resultadoAbandono([], [1, 2], 'A')?.sets).toEqual([
      [1, 6],
      [0, 6],
    ]);
  });
  it('si el rival ya ganó un set, el cortado alcanza', () => {
    expect(resultadoAbandono([[2, 6]], [3, 3], 'A')).toMatchObject({
      ganador: 'B',
      sets: [
        [2, 6],
        [3, 6],
      ],
    });
  });
  it('tercer set tras 1-1', () => {
    expect(
      resultadoAbandono(
        [
          [6, 1],
          [1, 6],
        ],
        [0, 4],
        'A',
      )?.sets,
    ).toEqual([
      [6, 1],
      [1, 6],
      [0, 6],
    ]);
  });
  it('rechaza datos imposibles', () => {
    expect(
      resultadoAbandono(
        [
          [6, 0],
          [6, 0],
        ],
        [0, 0],
        'A',
      ),
    ).toBeNull();
    expect(resultadoAbandono([], [6, 3], 'A')).toBeNull();
  });
});

import { partidosDelTorneo, turnosYPartidos, type TorneoParaTurnos } from './turnos';

const hora = (h: number, m = 0, dia = 12): Date => new Date(Date.UTC(2026, 11, dia, h + 3, m)); // hora argentina (-03:00)

const torneo = (
  id: string,
  parejas: number,
  canchaIds: string[],
  jornadas: Array<[Date, Date]>,
): TorneoParaTurnos => ({
  id,
  parejas,
  canchaIds,
  jornadas: jornadas.map(([inicio, fin]) => ({ inicio, fin })),
});

describe('partidosDelTorneo (SDD 4.5)', () => {
  it('zona única: 3, 6 o 10 partidos para 3, 4 o 5 parejas', () => {
    expect([3, 4, 5].map(partidosDelTorneo)).toEqual([3, 6, 10]);
  });

  // Filas de la tabla: [parejas desde, hasta, partidos desde, hasta].
  it.each([
    [6, 8, 9, 11],
    [9, 12, 16, 19],
    [13, 16, 20, 23],
    [17, 20, 31, 34],
    [21, 24, 36, 39],
    [25, 28, 40, 43],
    [29, 32, 44, 47],
    [33, 36, 59, 62],
    [37, 40, 66, 69],
    [41, 44, 72, 75],
    [45, 48, 76, 79],
    [49, 52, 80, 83],
    [53, 56, 84, 87],
    [57, 60, 88, 91],
    [61, 64, 92, 95],
  ])('de %i a %i parejas: de %i a %i partidos', (desde, hasta, min, max) => {
    const partidos = Array.from({ length: hasta - desde + 1 }, (_, i) =>
      partidosDelTorneo(desde + i),
    );
    expect(partidos).toEqual(Array.from({ length: max - min + 1 }, (_, i) => min + i));
  });
});

describe('turnosYPartidos (SDD 4.6 y P-05)', () => {
  it('8 parejas con 10 turnos no alcanzan; con 11 sí', () => {
    const diez = torneo('a', 8, ['c1'], [[hora(9), hora(24)]]); // 15 h = 10 turnos
    expect(turnosYPartidos('a', [diez])).toEqual({ turnos: 10, partidos: 11 });
    const once = torneo('a', 8, ['c1'], [[hora(9), hora(25, 30)]]); // 16,5 h = 11 turnos
    expect(turnosYPartidos('a', [once])).toEqual({ turnos: 11, partidos: 11 });
  });

  it('cuenta jornadas por canchas y descarta lo que no llega a 90 minutos', () => {
    const t = torneo(
      'a',
      3,
      ['c1', 'c2'],
      [
        [hora(9), hora(12, 59)], // 2 turnos
        [hora(9, 0, 13), hora(10, 30, 13)], // 1 turno
      ],
    );
    expect(turnosYPartidos('a', [t]).turnos).toBe(6);
  });

  it('con otro borrador en las mismas canchas y horarios suma partidos y cuenta cada turno una vez', () => {
    const a = torneo('a', 8, ['c1', 'c2'], [[hora(9), hora(18)]]); // 6 turnos por cancha
    const b = torneo('b', 6, ['c2', 'c1'], [[hora(9), hora(18)]]);
    expect(turnosYPartidos('a', [a, b])).toEqual({ turnos: 12, partidos: 20 });
  });

  it('no suma torneos en otro día ni en otras canchas', () => {
    const a = torneo('a', 8, ['c1'], [[hora(9), hora(18)]]);
    const otroDia = torneo('b', 8, ['c1'], [[hora(9, 0, 13), hora(18, 0, 13)]]);
    const otraCancha = torneo('c', 8, ['c2'], [[hora(9), hora(18)]]);
    expect(turnosYPartidos('a', [a, otroDia, otraCancha])).toEqual({ turnos: 6, partidos: 11 });
  });

  it('suma a través de otro torneo y une las franjas que se pisan en una cancha', () => {
    const a = torneo('a', 3, ['c1'], [[hora(9), hora(13, 30)]]); // c1 9:00-13:30
    const b = torneo('b', 3, ['c1', 'c2'], [[hora(12), hora(15)]]); // pisa a A en c1
    const c = torneo('c', 3, ['c2'], [[hora(14), hora(17)]]); // pisa a B en c2, no a A
    // c1: 9:00-15:00 = 4 turnos. c2: 12:00-17:00 = 3 turnos.
    expect(turnosYPartidos('a', [a, b, c])).toEqual({ turnos: 7, partidos: 9 });
  });

  it('franjas que se tocan sin pisarse se cuentan por separado', () => {
    const a = torneo('a', 3, ['c1'], [[hora(9), hora(11, 30)]]); // 1 turno
    const b = torneo('b', 3, ['c1'], [[hora(11, 30), hora(14)]]); // 1 turno, no comparte
    expect(turnosYPartidos('a', [a, b])).toEqual({ turnos: 1, partidos: 3 });
  });
});

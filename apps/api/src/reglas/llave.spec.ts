import { azarCon, mezclar } from './azar';
import {
  armarLlave,
  esqueletoDeLlave,
  ordenDePuestos,
  tablaDeLlave,
  type Clasificado,
  type Llave,
} from './llave';
import { partidosDelTorneo } from './turnos';

const c = (zona: number, puesto: 1 | 2 | 3): Clasificado => ({
  parejaId: `${'ABCDEFGHIJKLMNOP'[zona]}${puesto}`,
  zona,
  puesto,
});

const cruces = (orden: number[]) =>
  orden.flatMap((p, i) => (i % 2 ? [] : [`${p}-${orden[i + 1]}`])).join(', ');

// Parejas de cada partido de la primera ronda, de arriba hacia abajo.
const primeraRonda = (llave: Llave) =>
  llave.partidos
    .filter((p) => p.ronda === 1)
    .map((p) => [p.a, p.b].map((l) => ('parejaId' in l ? l.parejaId : '?')).join('-'));

describe('tablaDeLlave (SDD 4.5)', () => {
  it('zona única: sin llave', () => {
    expect([3, 4, 5].map(tablaDeLlave)).toEqual([null, null, null]);
  });

  // [parejas desde, hasta, zonas, 1ros y 2dos, terceros, bye, llave, partidos desde, hasta]
  it.each([
    [6, 8, 2, 4, 0, 0, 4, 9, 11],
    [9, 12, 3, 6, 2, 0, 8, 16, 19],
    [13, 16, 4, 8, 0, 0, 8, 20, 23],
    [17, 20, 5, 10, 5, 1, 16, 31, 34],
    [21, 24, 6, 12, 4, 0, 16, 36, 39],
    [25, 28, 7, 14, 2, 0, 16, 40, 43],
    [29, 32, 8, 16, 0, 0, 16, 44, 47],
    [33, 36, 9, 18, 9, 5, 32, 59, 62],
    [37, 40, 10, 20, 10, 2, 32, 66, 69],
    [41, 44, 11, 22, 10, 0, 32, 72, 75],
    [45, 48, 12, 24, 8, 0, 32, 76, 79],
    [49, 52, 13, 26, 6, 0, 32, 80, 83],
    [53, 56, 14, 28, 4, 0, 32, 84, 87],
    [57, 60, 15, 30, 2, 0, 32, 88, 91],
    [61, 64, 16, 32, 0, 0, 32, 92, 95],
  ])(
    '%i a %i parejas',
    (desde, hasta, zonas, primerosYSegundos, terceros, byes, llave, pDesde, pHasta) => {
      for (let n = desde; n <= hasta; n++) {
        expect(tablaDeLlave(n)).toEqual({
          zonas,
          primerosYSegundos,
          terceros,
          byes,
          llave,
          partidos: pDesde + n - desde,
        });
      }
      expect(tablaDeLlave(hasta)?.partidos).toBe(pHasta);
    },
  );
});

describe('ordenDePuestos (SDD 4.5)', () => {
  it.each([
    [4, '1-4, 2-3'],
    [8, '1-8, 4-5, 2-7, 3-6'],
    [16, '1-16, 8-9, 4-13, 5-12, 2-15, 7-10, 3-14, 6-11'],
    [
      32,
      '1-32, 16-17, 8-25, 9-24, 4-29, 13-20, 5-28, 12-21, 2-31, 15-18, 7-26, 10-23, 3-30, 14-19, 6-27, 11-22',
    ],
  ])('llave de %i', (tamano, esperado) => {
    expect(cruces(ordenDePuestos(tamano))).toBe(esperado);
  });
});

describe('armarLlave (SDD 4.5)', () => {
  it('2 zonas: el 2do va a la mitad opuesta a su 1ro', () => {
    const llave = armarLlave([c(1, 1), c(0, 1), c(0, 2), c(1, 2)]);
    expect(llave.partidos).toEqual([
      { ronda: 1, a: { parejaId: 'B1' }, b: { parejaId: 'A2' } },
      { ronda: 1, a: { parejaId: 'A1' }, b: { parejaId: 'B2' } },
      { ronda: 2, a: { ganadorDe: 0 }, b: { ganadorDe: 1 } },
    ]);
  });

  // 1ros A, B, C en 1, 2, 3. Mitades: arriba 1, 8, 4, 5; abajo 2, 7, 3, 6.
  it('3 zonas: 2dos en la mitad opuesta y terceros sin cruce de zona', () => {
    const llave = armarLlave([
      c(0, 1),
      c(1, 1),
      c(2, 1),
      c(1, 2),
      c(0, 2),
      c(2, 2),
      c(2, 3),
      c(1, 3),
      c(0, 3),
    ]);
    expect(llave.puestos.map((x) => x?.parejaId)).toEqual([
      'A1',
      'B1',
      'C1',
      'B2',
      'C2',
      'A2',
      'C3',
      'B3',
    ]);
    expect(primeraRonda(llave)).toEqual(['A1-B3', 'B2-C2', 'B1-C3', 'C1-A2']);
    expect(llave.partidos.map((p) => p.ronda)).toEqual([1, 1, 1, 1, 2, 2, 3]);
  });

  it('un tercero cede el primer puesto libre si el siguiente no se puede ubicar', () => {
    // C3 entraría en el 7 (contra B1), pero A3 solo puede ir al 7: en el 8 cruza con A1.
    const llave = armarLlave([
      c(0, 1),
      c(1, 1),
      c(2, 1),
      c(1, 2),
      c(0, 2),
      c(2, 2),
      c(2, 3),
      c(0, 3),
    ]);
    expect(llave.puestos.slice(6).map((x) => x?.parejaId)).toEqual(['A3', 'C3']);
  });

  it('con bye no se crea el partido y la pareja pasa directo', () => {
    const zonas = [0, 1, 2, 3, 4];
    const llave = armarLlave([1, 2, 3].flatMap((p) => zonas.map((z) => c(z, p as 1 | 2 | 3))));
    expect(llave.puestos[15]).toBeNull();
    expect(llave.partidos.filter((p) => p.ronda === 1)).toHaveLength(7);
    expect(llave.partidos.find((p) => p.ronda === 2)?.a).toEqual({ parejaId: 'A1' });
    expect(llave.partidos).toHaveLength(14); // 15 clasificados
  });
});

// Resultados al azar: orden al azar dentro de cada zona y entre zonas. Las zonas de 3 son las primeras.
function clasificadosAlAzar(parejas: number, semilla: number): Clasificado[] {
  const azar = azarCon(semilla);
  const zonas = Math.ceil(parejas / 4);
  const deTres = 4 * zonas - parejas;
  const porPuesto: Clasificado[][] = [[], [], []];
  for (let z = 0; z < zonas; z++) {
    const tamano = z < deTres ? 3 : 4;
    const orden = mezclar(
      Array.from({ length: tamano }, (_, i) => `${z}-${i}`),
      azar,
    );
    orden
      .slice(0, 3)
      .forEach((parejaId, i) =>
        porPuesto[i].push({ parejaId, zona: z, puesto: (i + 1) as 1 | 2 | 3 }),
      );
  }
  return porPuesto.flatMap((lista) => mezclar(lista, azar));
}

describe('armarLlave con resultados al azar (SDD P-09)', () => {
  const SEMILLAS = 400;

  // Junta los problemas y compara una sola vez: miles de expect por caso hacen lenta la prueba.
  it.each(Array.from({ length: 59 }, (_, i) => i + 6))('%i parejas', (parejas) => {
    const fila = tablaDeLlave(parejas)!;
    const orden = ordenDePuestos(fila.llave);
    const problemas: string[] = [];
    for (let semilla = 1; semilla <= SEMILLAS; semilla++) {
      const clasificados = clasificadosAlAzar(parejas, semilla);
      const llave = armarLlave(clasificados);
      const zonaDe = new Map(clasificados.map((x) => [x.parejaId, x.zona]));
      const mal = (que: string) => problemas.push(`semilla ${semilla}: ${que}`);

      // Completa: todos los que entran tienen puesto, una vez, y los partidos encadenan hasta la final.
      const ubicados = llave.puestos.filter((x) => x !== null);
      if (ubicados.length !== fila.primerosYSegundos + fila.terceros) mal('faltan clasificados');
      if (new Set(ubicados.map((x) => x.parejaId)).size !== ubicados.length) mal('pareja repetida');
      if (parejas + llave.partidos.length !== partidosDelTorneo(parejas))
        mal('cantidad de partidos');
      const referidos = llave.partidos
        .flatMap((p) => [p.a, p.b])
        .flatMap((l) => ('ganadorDe' in l ? [l.ganadorDe] : []))
        .sort((x, y) => x - y);
      if (
        referidos.join() !==
        llave.partidos
          .slice(0, -1)
          .map((_, i) => i)
          .join()
      )
        mal('partidos sueltos');

      // Sin cruces de la misma zona en la primera ronda.
      for (const p of llave.partidos) {
        if (
          'parejaId' in p.a &&
          'parejaId' in p.b &&
          zonaDe.get(p.a.parejaId) === zonaDe.get(p.b.parejaId)
        ) {
          mal(`cruce de zona ${p.a.parejaId}-${p.b.parejaId}`);
        }
      }

      // 1ro y 2do de cada zona en mitades opuestas.
      const mitad = new Map<string, number>();
      orden.forEach((p, i) => {
        const x = llave.puestos[p - 1];
        if (x && x.puesto < 3) mitad.set(`${x.zona}-${x.puesto}`, i < fila.llave / 2 ? 0 : 1);
      });
      for (let z = 0; z < fila.zonas; z++)
        if (mitad.get(`${z}-1`) === mitad.get(`${z}-2`)) mal(`zona ${z} en la misma mitad`);
    }
    expect(problemas).toEqual([]);
  });

  it('los mismos datos y el mismo sorteo dan la misma llave', () => {
    for (const parejas of [9, 17, 33, 64]) {
      expect(armarLlave(clasificadosAlAzar(parejas, 7))).toEqual(
        armarLlave(clasificadosAlAzar(parejas, 7)),
      );
    }
  });
});

describe('esqueletoDeLlave (P-10)', () => {
  it('tiene los mismos partidos que armarLlave, con el puesto en lugar de la pareja', () => {
    for (let parejas = 6; parejas <= 64; parejas++) {
      const llave = armarLlave(clasificadosAlAzar(parejas, parejas));
      const puestoDe = new Map(llave.puestos.map((c, i) => [c?.parejaId, i + 1]));
      const lado = (l: Llave['partidos'][number]['a']) =>
        'parejaId' in l ? { puesto: puestoDe.get(l.parejaId) } : l;
      expect(esqueletoDeLlave(Math.ceil(parejas / 4))).toEqual(
        llave.partidos.map((p) => ({ ronda: p.ronda, a: lado(p.a), b: lado(p.b) })),
      );
    }
  });
});

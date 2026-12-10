import { azarCon } from '../../reglas/azar';
import { armarZonas } from '../../reglas/zonas';
import { filasDelFixture, origenes } from './armado';
import {
  posiciones,
  propagar,
  puntajes,
  resultadoDeEntrada,
  type PartidoEstado,
  type ResultadoGuardado,
  type ZonaEstado,
} from './avance';

function torneo(n: number): { zonas: ZonaEstado[]; partidos: PartidoEstado[] } {
  let k = 0;
  const f = filasDelFixture(
    armarZonas(
      Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, puntos: 0 })),
      azarCon(n),
    ),
    () => `id${++k}`,
  );
  return {
    zonas: f.zonas.map((z) => ({
      id: z.id,
      parejas: f.parejas
        .filter((p) => p.zonaId === z.id)
        .sort((a, b) => a.ordenEnZona - b.ordenEnZona)
        .map((p) => ({ id: p.id, sorteo: p.sorteo })),
    })),
    partidos: f.partidos.map((p) => ({ ...p, resultado: null })),
  };
}

const gana = (ganador: 1 | 2): ResultadoGuardado =>
  resultadoDeEntrada({
    tipo: 'NORMAL',
    sets:
      ganador === 1
        ? [
            { games1: 6, games2: 3 },
            { games1: 6, games2: 4 },
          ]
        : [
            { games1: 3, games2: 6 },
            { games1: 4, games2: 6 },
          ],
  }) as ResultadoGuardado;

type Estado = ReturnType<typeof torneo>;
const cargar = (t: Estado, id: string, r: ResultadoGuardado, bajas = new Set<string>()) => {
  const out = propagar(
    t.zonas,
    t.partidos.map((p) => (p.id === id ? { ...p, resultado: r } : p)),
    bajas,
  );
  return { estado: { ...t, partidos: out.partidos }, borrados: out.borrados };
};

// Carga los partidos de una zona (índice) hasta terminarla, con la pareja 1 ganando.
function jugarZona(t: Estado, zona: number): Estado {
  for (;;) {
    const p = t.partidos.find(
      (x) => x.zonaId === t.zonas[zona].id && !x.resultado && x.pareja1Id && x.pareja2Id,
    );
    if (!p) return t;
    t = cargar(t, p.id, gana(1)).estado;
  }
}

// Carga el próximo partido definido sin resultado hasta terminar, con la pareja 1 ganando.
function jugarTodo(t: Estado, ganador: (p: PartidoEstado) => 1 | 2 = () => 1): Estado {
  for (;;) {
    const p = t.partidos.find((x) => !x.resultado && x.pareja1Id && x.pareja2Id);
    if (!p) return t;
    t = cargar(t, p.id, gana(ganador(p))).estado;
  }
}

describe('resultadoDeEntrada (SDD 4.3)', () => {
  it('valida los sets e indica cuál revisar', () => {
    expect(
      resultadoDeEntrada({
        tipo: 'NORMAL',
        sets: [
          { games1: 6, games2: 4 },
          { games1: 6, games2: 5 },
        ],
      }),
    ).toEqual({ field: 'sets.1', message: expect.any(String) });
    expect(
      resultadoDeEntrada({
        tipo: 'NORMAL',
        sets: [
          { games1: 6, games2: 4 },
          { games1: 6, games2: 4 },
          { games1: 6, games2: 4 },
        ],
      }),
    ).toMatchObject({ field: 'sets' });
  });

  it('W.O. se guarda 6-0 y 6-0 para quien se presentó', () => {
    expect(resultadoDeEntrada({ tipo: 'WO', ganador: 2 })).toEqual({
      tipo: 'WO',
      ganador: 2,
      sets: [
        { games1: 0, games2: 6 },
        { games1: 0, games2: 6 },
      ],
    });
  });

  it('abandono: completa el set en curso y los que faltan', () => {
    // La pareja 2 ganó el primero 6-4 y perdía 2-3 el segundo cuando abandonó.
    expect(
      resultadoDeEntrada({
        tipo: 'ABANDONO',
        ganador: 1,
        sets: [
          { games1: 4, games2: 6 },
          { games1: 3, games2: 2 },
        ],
      }),
    ).toEqual({
      tipo: 'ABANDONO',
      ganador: 1,
      sets: [
        { games1: 4, games2: 6 },
        { games1: 6, games2: 2 },
        { games1: 6, games2: 0 },
      ],
    });
    expect(resultadoDeEntrada({ tipo: 'ABANDONO', ganador: 1, sets: [] })).toMatchObject({
      field: 'sets',
    });
  });
});

describe('propagar', () => {
  it.each([3, 4, 5, 6, 7, 9, 14, 17, 33, 64])(
    '%i parejas: se juega completo, sin cambios de más, con un campeón',
    (n) => {
      const t = jugarTodo(torneo(n));
      expect(t.partidos.every((p) => p.resultado)).toBe(true);
      const again = propagar(t.zonas, t.partidos, new Set());
      expect(again.borrados).toEqual([]);
      expect(again.partidos).toEqual(t.partidos);
      const pts = puntajes(t.zonas, t.partidos);
      expect(pts.filter((p) => p.instancia === 'CAMPEON')).toHaveLength(1);
      expect(pts.filter((p) => p.instancia === 'FINALISTA')).toHaveLength(1);
      expect(pts).toHaveLength(n);
    },
  );

  it('zona de 4: la segunda ronda se define con la primera', () => {
    let t = torneo(8);
    const zonaA = t.partidos.filter((p) => p.zonaId === t.zonas[0].id);
    expect(zonaA[2]).toMatchObject({ pareja1Id: null, pareja2Id: null });
    t = cargar(t, zonaA[0].id, gana(2)).estado;
    t = cargar(t, zonaA[1].id, gana(1)).estado;
    const [, , ganadores, perdedores] = t.partidos.filter((p) => p.zonaId === t.zonas[0].id);
    expect([ganadores.pareja1Id, ganadores.pareja2Id]).toEqual([
      zonaA[0].pareja2Id,
      zonaA[1].pareja1Id,
    ]);
    expect([perdedores.pareja1Id, perdedores.pareja2Id]).toEqual([
      zonaA[0].pareja1Id,
      zonaA[1].pareja2Id,
    ]);
  });

  it('con todas las zonas terminadas ubica a los clasificados y los bye pasan directo', () => {
    // 17 parejas: 5 zonas, llave de 16 con 15 clasificados: el puesto 1 pasa directo a cuartos.
    const t = jugarTodo(torneo(17));
    const llave = t.partidos.filter((p) => p.ronda);
    expect(llave).toHaveLength(14);
    const clasificados = posiciones(t.zonas, t.partidos)
      .flat()
      .filter((f) => f.clasifica);
    expect(clasificados).toHaveLength(15);
    const primero = posiciones(t.zonas, t.partidos)[0][0].id;
    const juega = llave.filter((p) => p.pareja1Id === primero || p.pareja2Id === primero);
    expect(juega.every((p) => p.ronda !== 'OCTAVOS')).toBe(true);
  });

  it('corrección en la llave: borra solo los resultados que dependían del ganador', () => {
    const t = jugarTodo(torneo(8));
    const [semi1, semi2, final] = t.partidos.filter((p) => p.ronda);
    const r = cargar(t, semi1.id, gana(2));
    expect(r.borrados).toEqual([final.id]);
    const despues = r.estado.partidos;
    expect(despues.find((p) => p.id === semi2.id)!.resultado).toEqual(semi2.resultado);
    expect(despues.find((p) => p.id === final.id)!.pareja1Id).toBe(semi1.pareja2Id);
  });

  it('corrección en una zona: si clasifican las mismas, la llave no cambia; si no, se borra toda', () => {
    const t = jugarTodo(torneo(6)); // zonas de 3: 1-3, 2-3, 1-2
    const [a13, a23] = t.partidos.filter((p) => p.zonaId === t.zonas[0].id);
    const mismas = cargar(t, a13.id, {
      tipo: 'NORMAL',
      ganador: 1,
      sets: [
        { games1: 7, games2: 5 },
        { games1: 6, games2: 0 },
      ],
    });
    expect(mismas.borrados).toEqual([]);
    // El 3ro le gana al 2do: pasa a ser 2do y clasifica otra pareja.
    const otras = cargar(t, a23.id, gana(2));
    const llave = t.partidos.filter((p) => p.ronda).map((p) => p.id);
    expect(otras.borrados.sort()).toEqual([...llave].sort());
    const semis = otras.estado.partidos.filter((p) => p.ronda === 'SEMIFINAL');
    expect(semis.flatMap((p) => [p.pareja1Id, p.pareja2Id])).toContain(a23.pareja2Id);
  });

  it('una zona que queda incompleta vacía sus lugares de la llave', () => {
    const t = jugarTodo(torneo(8));
    const [primero] = t.partidos.filter((p) => p.zonaId === t.zonas[0].id);
    const r = cargar(t, primero.id, gana(2));
    // 2 de la 2da ronda de la zona y los 3 de la llave.
    expect(r.borrados).toHaveLength(5);
    // Semifinales A1-B2 y B1-A2: quedan las de la zona B.
    const [semi1, semi2, final] = r.estado.partidos.filter((p) => p.ronda);
    const [b1, b2] = posiciones(t.zonas, t.partidos)[1].map((f) => f.id);
    expect([semi1.pareja1Id, semi1.pareja2Id]).toEqual([null, b2]);
    expect([semi2.pareja1Id, semi2.pareja2Id]).toEqual([b1, null]);
    expect([final.pareja1Id, final.pareja2Id]).toEqual([null, null]);
  });

  it('con una sola zona terminada, su 1ro y su 2do ya están en la llave', () => {
    // 16 parejas: 4 zonas, llave de 8 (1-8, 4-5, 2-7, 3-6). A1 en el puesto 1 y A2 en el 6.
    const t = jugarZona(torneo(16), 0);
    const tablas = posiciones(t.zonas, t.partidos);
    const [a1, a2] = tablas[0].map((f) => f.id);
    expect(tablas[0].map((f) => f.clasifica)).toEqual([true, true, false, false]);
    expect(tablas[1].every((f) => f.clasifica === null)).toBe(true);
    const llave = t.partidos.filter((p) => p.ronda === 'CUARTOS');
    expect(llave.map((p) => [p.pareja1Id, p.pareja2Id])).toEqual([
      [a1, null],
      [null, null],
      [null, null],
      [null, a2],
    ]);
    const textos = origenes(t.partidos, 4);
    expect(llave.map((p) => textos.get(p.id))).toEqual([
      [null, '2do de zona C'],
      ['1ro de zona D', '2do de zona B'],
      ['1ro de zona B', '2do de zona D'],
      ['1ro de zona C', null],
    ]);
  });

  it('los terceros entran recién con todas las zonas terminadas', () => {
    // 9 parejas: 3 zonas de 3, llave de 8 con 2 terceros en los puestos 7 y 8.
    let t = jugarZona(jugarZona(torneo(9), 0), 1);
    const cuartos = () => t.partidos.filter((p) => p.ronda === 'CUARTOS');
    expect(posiciones(t.zonas, t.partidos)[0].map((f) => f.clasifica)).toEqual([true, true, null]);
    // 1-8 y 2-7 esperan a los terceros; 4-5 (B2-C2) y 3-6 (C1-A2), a la zona C.
    expect(cuartos().map((p) => [!!p.pareja1Id, !!p.pareja2Id])).toEqual([
      [true, false],
      [true, false],
      [true, false],
      [false, true],
    ]);
    const textos = origenes(t.partidos, 3);
    expect(cuartos().map((p) => textos.get(p.id)![1])).toEqual([
      'Mejor 3ro (2)',
      '2do de zona C',
      'Mejor 3ro (1)',
      null,
    ]);
    t = jugarZona(t, 2);
    expect(cuartos().every((p) => p.pareja1Id && p.pareja2Id)).toBe(true);
    const terceros = posiciones(t.zonas, t.partidos).map((z) => z[2].clasifica);
    expect(terceros.filter((x) => x === true)).toHaveLength(2);
    expect(terceros.filter((x) => x === false)).toHaveLength(1);
  });

  it('corrección en una zona ya ubicada: cambia su lugar y se borran los resultados de la llave', () => {
    // 9 parejas: con las zonas A y C terminadas ya se juega C1-A2 (puestos 3 y 6).
    let t = jugarZona(jugarZona(torneo(9), 0), 2);
    const c1a2 = t.partidos.filter((p) => p.ronda === 'CUARTOS')[3];
    t = cargar(t, c1a2.id, gana(1)).estado;
    const [, a23] = t.partidos.filter((p) => p.zonaId === t.zonas[0].id);
    // El 3ro de la zona A le gana al 2do: pasa a ser 2do y toma su lugar.
    const r = cargar(t, a23.id, gana(2));
    expect(r.borrados).toEqual([c1a2.id]);
    const nuevo = r.estado.partidos.find((p) => p.id === c1a2.id)!;
    expect(nuevo.pareja2Id).toBe(a23.pareja2Id);
    expect(nuevo.pareja1Id).toBe(c1a2.pareja1Id);
  });

  it('retiradas: pierden por W.O. lo pendiente; si se cruzan dos, pasa la primera', () => {
    const t = torneo(8);
    const zona = t.zonas[0];
    const [m1, m2] = t.partidos.filter((p) => p.zonaId === zona.id);
    const r = propagar(t.zonas, t.partidos, new Set([m1.pareja1Id!, m2.pareja1Id!]));
    expect(r.borrados).toEqual([]);
    const [r1, r2, ganadores, perdedores] = r.partidos.filter((p) => p.zonaId === zona.id);
    expect(r1.resultado).toMatchObject({ tipo: 'WO', ganador: 2 });
    expect(r2.resultado).toMatchObject({ tipo: 'WO', ganador: 2 });
    expect(ganadores.resultado).toBeNull();
    expect(perdedores).toMatchObject({
      pareja1Id: m1.pareja1Id,
      pareja2Id: m2.pareja1Id,
      resultado: { tipo: 'WO', ganador: 1 },
    });
  });
});

describe('puntajes (SDD 4.8)', () => {
  it('zona única: campeón, finalista y 100 para el resto', () => {
    const t = jugarTodo(torneo(4));
    const pts = puntajes(t.zonas, t.partidos)
      .map((p) => p.puntos)
      .sort((a, b) => b - a);
    expect(pts).toEqual([1000, 800, 100, 100]);
  });

  it('no suma la pareja que no jugó ningún partido', () => {
    const t0 = torneo(3);
    const baja = t0.zonas[0].parejas[2].id;
    const r = propagar(t0.zonas, t0.partidos, new Set([baja]));
    const t = jugarTodo({ zonas: t0.zonas, partidos: r.partidos });
    expect(puntajes(t.zonas, t.partidos).map((p) => p.parejaId)).not.toContain(baja);
  });
});

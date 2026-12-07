import { azarCon } from '../../reglas/azar';
import { armarZonas } from '../../reglas/zonas';
import { filasDelFixture } from './armado';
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

  it('una zona que queda incompleta vacía la llave', () => {
    const t = jugarTodo(torneo(8));
    const [primero] = t.partidos.filter((p) => p.zonaId === t.zonas[0].id);
    const r = cargar(t, primero.id, gana(2));
    // 2 de la 2da ronda de la zona y los 3 de la llave.
    expect(r.borrados).toHaveLength(5);
    expect(r.estado.partidos.filter((p) => p.ronda).every((p) => !p.pareja1Id)).toBe(true);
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

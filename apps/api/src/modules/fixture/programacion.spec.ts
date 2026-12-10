import { aIsoArgentina } from '@padelpro/shared';
import { ErrorApi } from '../../common/error-api';
import { armarZonas } from '../../reglas/zonas';
import { azarCon } from '../../reglas/azar';
import { filasDelFixture, origenes, superpuestos } from './armado';
import { planificar, type TorneoLeido } from './programacion';

const contador = () => {
  let n = 0;
  return () => `id-${++n}`;
};

const torneo = (id: string, parejas: number, extra: Partial<TorneoLeido> = {}): TorneoLeido => ({
  id,
  nombre: `Torneo ${id}`,
  estado: 'INSCRIPCION_CERRADA',
  circuitoId: 'c',
  tipo: 'MASCULINO',
  complejoId: 'sede',
  canchas: [
    { id: 'k1', complejoId: 'sede' },
    { id: 'k2', complejoId: 'sede' },
  ],
  // 9:00 a 18:00 en Argentina.
  jornadas: [{ inicio: new Date('2026-12-12T12:00:00Z'), fin: new Date('2026-12-12T21:00:00Z') }],
  parejas: Array.from({ length: parejas }, (_, i) => ({
    id: `${id}-p${i + 1}`,
    estado: 'CONFIRMADA' as const,
    zonaId: null,
    jugadorIds: [`${id}-j${2 * i}`, `${id}-j${2 * i + 1}`],
  })),
  zonas: [],
  partidos: [],
  ...extra,
});

const codigo = (f: () => unknown): string => {
  try {
    f();
  } catch (e) {
    return e instanceof ErrorApi ? `${e.codigo} ${e.detalles.map((d) => d.field).join(',')}` : '?';
  }
  return 'sin error';
};

describe('filasDelFixture', () => {
  it('8 parejas: 2 zonas de 4, semifinales y final enlazadas', () => {
    const zonas = armarZonas(
      Array.from({ length: 8 }, (_, i) => ({ id: `p${i}`, puntos: 0 })),
      azarCon(1),
    );
    const f = filasDelFixture(zonas, contador());
    expect(f.zonas.map((z) => z.letra)).toEqual(['A', 'B']);
    expect(f.partidos.map((p) => p.ronda ?? 'zona')).toEqual([
      ...Array(8).fill('zona'),
      'SEMIFINAL',
      'SEMIFINAL',
      'FINAL',
    ]);
    const [semi1, semi2, final] = f.partidos.slice(8);
    expect([semi1.ganadorPasaAId, semi1.ganadorLado]).toEqual([final.id, 1]);
    expect([semi2.ganadorPasaAId, semi2.ganadorLado]).toEqual([final.id, 2]);
    // Zona de 4: ganadores y perdedores de la primera ronda pasan a la segunda.
    const [p1, p2, ganadores, perdedores] = f.partidos;
    expect([p1.ganadorPasaAId, p1.perdedorPasaAId, p2.ganadorLado]).toEqual([
      ganadores.id,
      perdedores.id,
      2,
    ]);
    expect(f.partidos.map((p) => p.numero)).toEqual(f.partidos.map((_, i) => i + 1));

    const textos = origenes(f.partidos, 2);
    expect(textos.get(ganadores.id)).toEqual(['Ganador del partido 1', 'Ganador del partido 2']);
    expect(textos.get(perdedores.id)).toEqual(['Perdedor del partido 1', 'Perdedor del partido 2']);
    expect(textos.get(semi1.id)).toEqual(['1ro de zona A', '2do de zona B']);
    expect(textos.get(semi2.id)).toEqual(['1ro de zona B', '2do de zona A']);
    expect(textos.get(final.id)).toEqual(['Ganador del partido 9', 'Ganador del partido 10']);
    expect(textos.get(p1.id)).toEqual([null, null]);
  });

  it('zona única: sin llave', () => {
    const zonas = armarZonas(
      Array.from({ length: 5 }, (_, i) => ({ id: `p${i}`, puntos: 0 })),
      azarCon(1),
    );
    const f = filasDelFixture(zonas, contador());
    expect(f.partidos).toHaveLength(10);
    expect(f.partidos.every((p) => p.ronda === null && p.pareja1Id && p.pareja2Id)).toBe(true);
  });
});

describe('planificar (CU-12, SDD 4.6)', () => {
  it('8 parejas en 2 canchas: el ejemplo de la SDD 4.6', () => {
    const plan = planificar('t', [torneo('t', 8)], [], 1, contador());
    const [nuevo] = plan.nuevos;
    const hora = (id: string) => {
      const h = plan.horarios.find((x) => x.id === id);
      return h?.inicio ? aIsoArgentina(h.inicio).slice(11, 16) : null;
    };
    const llave = nuevo.partidos.filter((p) => p.ronda);
    expect(llave.map((p) => hora(p.id))).toEqual(['15:00', '15:00', '16:30']);
    const porZona = nuevo.zonas.map((z) =>
      [...new Set(nuevo.partidos.filter((p) => p.zonaId === z.id).map((p) => hora(p.id)))].sort(),
    );
    expect(porZona.sort()).toEqual([
      ['09:00', '10:30'],
      ['12:00', '13:30'],
    ]);
    expect(plan.torneosAfectados).toEqual([]);
  });

  it('misma semilla, mismo fixture', () => {
    const datos = [torneo('t', 11)];
    expect(planificar('t', datos, [], 5, contador())).toEqual(
      planificar('t', datos, [], 5, contador()),
    );
  });

  it('SDD 4.2: ordena por puntos del ranking del año del torneo', () => {
    const t = torneo('t', 6);
    const ranking = [
      { circuitoId: 'c', tipo: 'MASCULINO', anio: 2026, jugadorId: 't-j10', puntos: 1000 },
      { circuitoId: 'c', tipo: 'MASCULINO', anio: 2025, jugadorId: 't-j8', puntos: 5000 },
    ];
    const [nuevo] = planificar('t', [t], ranking, 3, contador()).nuevos;
    // La pareja 6 (jugador j10) es la primera del ranking: puesto 1 de la zona A.
    expect(nuevo.parejas.find((p) => p.id === 't-p6')).toMatchObject({
      zonaId: nuevo.zonas[0].id,
      ordenEnZona: 1,
    });
  });

  it('con 2 parejas confirmadas responde FALTAN_PAREJAS', () => {
    expect(codigo(() => planificar('t', [torneo('t', 2)], [], 1))).toBe('FALTAN_PAREJAS t');
  });

  it('otro torneo en las mismas canchas con la inscripción abierta: INSCRIPCIONES_ABIERTAS', () => {
    const otro = torneo('o', 4, { estado: 'INSCRIPCION_ABIERTA' });
    expect(codigo(() => planificar('t', [torneo('t', 4), otro], [], 1))).toBe(
      'INSCRIPCIONES_ABIERTAS o',
    );
    // En otras canchas no cuenta.
    const lejos = { ...otro, canchas: [{ id: 'k9', complejoId: 'otro' }] };
    expect(codigo(() => planificar('t', [torneo('t', 4), lejos], [], 1))).toBe('sin error');
  });

  it('el torneo en juego no se puede armar', () => {
    expect(codigo(() => planificar('t', [torneo('t', 4, { estado: 'EN_JUEGO' })], [], 1))).toBe(
      'ESTADO_INVALIDO ',
    );
  });

  it('arma también los torneos del grupo sin fixture, conserva las zonas de los otros y respeta los fijos', () => {
    const previo = planificar('b', [torneo('b', 4)], [], 1, contador()).nuevos[0];
    const b = torneo('b', 4, {
      zonas: previo.zonas,
      parejas: torneo('b', 4).parejas.map((p) => ({
        ...p,
        zonaId: previo.parejas.find((x) => x.id === p.id)!.zonaId,
      })),
      partidos: previo.partidos.map((p) => ({ ...p, canchaId: null, inicio: null })),
    });
    const c = torneo('c', 3);
    // En juego: sus partidos ocupan k1 a las 9:00.
    const enJuego = torneo('e', 0, {
      estado: 'EN_JUEGO',
      partidos: [
        { ...previo.partidos[0], id: 'fijo', canchaId: 'k1', inicio: c.jornadas[0].inicio },
      ],
    });
    const plan = planificar('a', [torneo('a', 3), b, c, enJuego], [], 1, contador());
    expect(plan.nuevos.map((n) => n.torneoId).sort()).toEqual(['a', 'c']);
    expect(plan.torneosAfectados.map((t) => t.id).sort()).toEqual(['b', 'c']);
    // b conserva sus partidos y recibe horario.
    expect(previo.partidos.every((p) => plan.horarios.some((h) => h.id === p.id && h.inicio))).toBe(
      true,
    );
    expect(plan.horarios.some((h) => h.id === 'fijo')).toBe(false);
    expect(
      plan.horarios.some(
        (h) => h.canchaId === 'k1' && h.inicio?.getTime() === c.jornadas[0].inicio.getTime(),
      ),
    ).toBe(false);
  });
});

describe('superpuestos (RF-34)', () => {
  const u = (id: string, canchaId: string, minutos: number, jugadorIds: string[] = []) => ({
    id,
    canchaId,
    inicio: new Date(Date.UTC(2026, 11, 12, 12, minutos)),
    jugadorIds,
  });
  it('misma cancha o mismo jugador en horarios que se pisan', () => {
    const todos = [
      u('a', 'k1', 0, ['j1']),
      u('b', 'k1', 89),
      u('c', 'k2', 30, ['j1']),
      u('d', 'k3', 120, ['j1']),
    ];
    expect(superpuestos(todos, todos)).toEqual(['a', 'b', 'c']);
    expect(superpuestos([todos[3]], todos)).toEqual([]);
  });
});

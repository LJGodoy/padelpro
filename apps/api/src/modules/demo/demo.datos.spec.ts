import { incumplimiento } from '../../reglas/elegibilidad';
import { datosDemo, type Aleatorio } from './demo.datos';

const AHORA = new Date('2026-12-07T15:00:00Z');

function contador(): Aleatorio {
  let n = 0;
  const hex = () => (++n).toString(16).padStart(12, '0');
  return {
    id: () => `00000000-0000-4000-8000-${hex()}`,
    codigo: () => `codigo${hex()}`.slice(-20).padStart(20, 'x'),
    sufijo: hex,
  };
}

const datos = datosDemo('00000000-0000-4000-8000-ffffffffffff', AHORA, contador());
const porTorneo = <T extends { torneoId: string }>(filas: T[], id: string) =>
  filas.filter((f) => f.torneoId === id);

describe('datosDemo', () => {
  it('con la misma semilla y los mismos ids da lo mismo', () => {
    expect(datosDemo('00000000-0000-4000-8000-ffffffffffff', AHORA, contador())).toEqual(datos);
  });

  it('2 complejos de 4 canchas, 3 circuitos y 9 torneos: 3 de cada estado', () => {
    expect(datos.complejos).toHaveLength(2);
    expect(datos.canchas).toHaveLength(8);
    expect(datos.circuitos).toHaveLength(3);
    expect(datos.torneos).toHaveLength(9);
    for (const estado of ['FINALIZADO', 'EN_JUEGO', 'INSCRIPCION_ABIERTA']) {
      expect(datos.torneos.filter((t) => t.estado === estado)).toHaveLength(3);
    }
    // Cada circuito tiene un solo tipo, el de sus 3 torneos, y entre los tres están los tres tipos.
    for (const c of datos.circuitos) {
      const propios = datos.torneos.filter((t) => t.circuitoId === c.id);
      expect(propios).toHaveLength(3);
      expect(propios.every((t) => t.tipo === c.tipo)).toBe(true);
    }
    expect(new Set(datos.circuitos.map((c) => c.tipo)).size).toBe(3);
    expect(new Set(datos.jugadores.map((j) => j.dni)).size).toBe(datos.jugadores.length);
    expect(datos.jugadores.every((j) => /^\d{8}$/.test(j.dni))).toBe(true);
  });

  it('parejas válidas según las reglas del circuito, sin jugadores repetidos por torneo', () => {
    // Las parejas se armaron antes de los ascensos: se controlan con la categoría de entonces.
    const antes = new Map(datos.cambiosCategoria.map((x) => [x.jugadorId, x.categoriaAnterior]));
    const jugador = new Map(
      datos.jugadores.map((j) => [j.id!, { ...j, categoria: antes.get(j.id!) ?? j.categoria }]),
    );
    for (const t of datos.torneos) {
      const c = datos.circuitos.find((x) => x.id === t.circuitoId)!;
      const parejas = porTorneo(datos.parejas, t.id);
      expect(parejas).toHaveLength(t.estado === 'INSCRIPCION_ABIERTA' ? 10 : 16);
      const pj = porTorneo(datos.parejaJugadores, t.id);
      expect(new Set(pj.map((x) => x.jugadorId)).size).toBe(pj.length);
      for (const p of parejas) {
        const [a, b] = pj.filter((x) => x.parejaId === p.id).map((x) => jugador.get(x.jugadorId)!);
        expect(incumplimiento(c, t.tipo, [a, b])).toBeNull();
      }
      if (t.estado === 'INSCRIPCION_ABIERTA') {
        expect(parejas.filter((p) => p.estado === 'CONFIRMADA')).toHaveLength(6);
        expect(porTorneo(datos.partidos, t.id)).toHaveLength(0);
        expect(t.inscripcionCierraEn > AHORA).toBe(true);
      } else {
        expect(parejas.every((p) => p.estado === 'CONFIRMADA' && p.zonaId)).toBe(true);
      }
    }
  });

  it('finalizados completos y con puntos; en juego con resultados pendientes y todo con horario', () => {
    for (const t of datos.torneos.filter((x) => x.estado !== 'INSCRIPCION_ABIERTA')) {
      const partidos = porTorneo(datos.partidos, t.id);
      expect(partidos).toHaveLength(23); // 4 zonas de 4 y llave de 8
      expect(partidos.every((p) => p.canchaId && p.inicio)).toBe(true);
      const conResultado = partidos.filter((p) => p.resultado);
      if (t.estado === 'FINALIZADO') {
        expect(conResultado).toHaveLength(23);
        expect(t.finalizadoEn).toBeTruthy();
        // 32 jugadores con puntos; el campeón suma 1000.
        const puntos = porTorneo(datos.puntajes, t.id);
        expect(puntos).toHaveLength(32);
        expect(puntos.filter((p) => p.instancia === 'CAMPEON')).toHaveLength(2);
        expect(puntos.every((p) => p.anio === 2026)).toBe(true);
      } else {
        expect(conResultado.length).toBeGreaterThan(0);
        expect(conResultado.length).toBeLessThan(23);
        expect(porTorneo(datos.puntajes, t.id)).toHaveLength(0);
      }
    }
    const tipos = new Set(datos.partidos.map((p) => p.resultado));
    expect(tipos).toEqual(new Set(['NORMAL', 'WO', 'ABANDONO', null]));
  });

  it('un campeón por circuito asciende después de que termina su torneo', () => {
    expect(datos.cambiosCategoria).toHaveLength(3);
    for (const c of datos.circuitos) {
      const finalizado = datos.torneos.find(
        (t) => t.circuitoId === c.id && t.estado === 'FINALIZADO',
      )!;
      const campeones = new Set(
        porTorneo(datos.puntajes, finalizado.id)
          .filter((p) => p.instancia === 'CAMPEON')
          .map((p) => p.jugadorId),
      );
      const cambio = datos.cambiosCategoria.find((x) => campeones.has(x.jugadorId))!;
      expect(cambio.categoriaNueva).toBeLessThan(cambio.categoriaAnterior);
      expect(cambio.cambiadaEn! > finalizado.finalizadoEn!).toBe(true);
      expect(datos.jugadores.find((j) => j.id === cambio.jugadorId)!.categoria).toBe(
        cambio.categoriaNueva,
      );
    }
  });
});

import { estadosTorneo, type EstadoTorneo } from '@padelpro/shared';
import { ErrorApi } from '../../common/error-api';
import {
  controlarAntesDeEmpezar,
  controlarEdicion,
  estadoEfectivo,
  transicionar,
  transiciones,
  type Transicion,
} from './estados';

// Las flechas del diagrama de docs/casos-de-uso.md 1.1, escritas aparte para no probar la tabla contra sí misma.
const permitidas: Array<[EstadoTorneo, Transicion, EstadoTorneo]> = [
  ['BORRADOR', 'abrirInscripcion', 'INSCRIPCION_ABIERTA'],
  ['INSCRIPCION_ABIERTA', 'cerrarInscripcion', 'INSCRIPCION_CERRADA'],
  ['INSCRIPCION_CERRADA', 'abrirInscripcion', 'INSCRIPCION_ABIERTA'],
  ['INSCRIPCION_CERRADA', 'iniciar', 'EN_JUEGO'],
  ['EN_JUEGO', 'finalizar', 'FINALIZADO'],
  ['BORRADOR', 'cancelar', 'CANCELADO'],
  ['INSCRIPCION_ABIERTA', 'cancelar', 'CANCELADO'],
  ['INSCRIPCION_CERRADA', 'cancelar', 'CANCELADO'],
  ['EN_JUEGO', 'cancelar', 'CANCELADO'],
];

const codigoDe = (f: () => unknown): string | undefined => {
  try {
    f();
  } catch (e) {
    return e instanceof ErrorApi ? e.codigo : 'OTRO';
  }
  return undefined;
};

describe('máquina de estados del torneo', () => {
  const todas = estadosTorneo.flatMap((estado) =>
    (Object.keys(transiciones) as Transicion[]).map((t) => [estado, t] as const),
  );

  it.each(permitidas)('%s con %s pasa a %s', (desde, t, hacia) => {
    expect(transicionar(desde, t)).toBe(hacia);
  });

  it.each(todas.filter(([estado, t]) => !permitidas.some(([d, p]) => d === estado && p === t)))(
    '%s no permite %s: ESTADO_INVALIDO',
    (estado, t) => {
      expect(codigoDe(() => transicionar(estado, t))).toBe('ESTADO_INVALIDO');
    },
  );

  it('ADR-06: con la fecha de cierre vencida la inscripción abierta cuenta como cerrada', () => {
    const cierre = new Date('2026-12-10T23:00:00Z');
    const abierto = { estado: 'INSCRIPCION_ABIERTA' as const, inscripcionCierraEn: cierre };
    expect(estadoEfectivo(abierto, new Date(cierre.getTime() - 1))).toBe('INSCRIPCION_ABIERTA');
    expect(estadoEfectivo(abierto, cierre)).toBe('INSCRIPCION_CERRADA');
    expect(estadoEfectivo({ estado: 'BORRADOR', inscripcionCierraEn: cierre }, cierre)).toBe(
      'BORRADOR',
    );
  });

  it('edición: tipo y circuito solo en borrador, la fecha de cierre hasta que cierra y el resto hasta que empieza', () => {
    expect(codigoDe(() => controlarEdicion('BORRADOR', ['tipo', 'circuitoId', 'jornadas']))).toBe(
      undefined,
    );
    expect(codigoDe(() => controlarEdicion('INSCRIPCION_ABIERTA', ['tipo']))).toBe(
      'ESTADO_INVALIDO',
    );
    expect(codigoDe(() => controlarEdicion('INSCRIPCION_ABIERTA', ['inscripcionCierraEn']))).toBe(
      undefined,
    );
    expect(codigoDe(() => controlarEdicion('INSCRIPCION_CERRADA', ['inscripcionCierraEn']))).toBe(
      'ESTADO_INVALIDO',
    );
    expect(
      codigoDe(() => controlarEdicion('INSCRIPCION_CERRADA', ['cupoParejas', 'canchaIds'])),
    ).toBe(undefined);
    for (const estado of ['EN_JUEGO', 'FINALIZADO', 'CANCELADO'] as const) {
      expect(codigoDe(() => controlarEdicion(estado, ['nombre']))).toBe('ESTADO_INVALIDO');
    }
  });

  it('RF-16: las parejas se confirman hasta que empieza el torneo', () => {
    for (const estado of estadosTorneo) {
      const empezo = ['EN_JUEGO', 'FINALIZADO', 'CANCELADO'].includes(estado);
      expect(codigoDe(() => controlarAntesDeEmpezar(estado))).toBe(
        empezo ? 'ESTADO_INVALIDO' : undefined,
      );
    }
  });
});

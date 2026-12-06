import type { EstadoTorneo, TorneoEdicion } from '@padelpro/shared';
import { ErrorApi } from '../../common/error-api';

// Único lugar que decide los cambios de estado: diagrama de docs/casos-de-uso.md 1.1.
// Se puede cancelar desde cualquier estado anterior a finalizado.
export const transiciones = {
  abrirInscripcion: { desde: ['BORRADOR', 'INSCRIPCION_CERRADA'], hacia: 'INSCRIPCION_ABIERTA' },
  cerrarInscripcion: { desde: ['INSCRIPCION_ABIERTA'], hacia: 'INSCRIPCION_CERRADA' },
  iniciar: { desde: ['INSCRIPCION_CERRADA'], hacia: 'EN_JUEGO' },
  finalizar: { desde: ['EN_JUEGO'], hacia: 'FINALIZADO' },
  cancelar: {
    desde: ['BORRADOR', 'INSCRIPCION_ABIERTA', 'INSCRIPCION_CERRADA', 'EN_JUEGO'],
    hacia: 'CANCELADO',
  },
} as const satisfies Record<string, { desde: readonly EstadoTorneo[]; hacia: EstadoTorneo }>;
export type Transicion = keyof typeof transiciones;

export const antesDeEmpezar: readonly EstadoTorneo[] = [
  'BORRADOR',
  'INSCRIPCION_ABIERTA',
  'INSCRIPCION_CERRADA',
];

// PATCH (docs/api.md 2.5): tipo y circuito solo en borrador; el resto, hasta que empieza. La fecha de
// cierre no se cambia con la inscripción cerrada: reabrir es una transición (abrirInscripcion).
const editableEn: Record<keyof TorneoEdicion, readonly EstadoTorneo[]> = {
  circuitoId: ['BORRADOR'],
  tipo: ['BORRADOR'],
  inscripcionCierraEn: ['BORRADOR', 'INSCRIPCION_ABIERTA'],
  nombre: antesDeEmpezar,
  complejoId: antesDeEmpezar,
  cupoParejas: antesDeEmpezar,
  jornadas: antesDeEmpezar,
  canchaIds: antesDeEmpezar,
};

const nombres: Record<EstadoTorneo, string> = {
  BORRADOR: 'en borrador',
  INSCRIPCION_ABIERTA: 'con la inscripción abierta',
  INSCRIPCION_CERRADA: 'con la inscripción cerrada',
  EN_JUEGO: 'en juego',
  FINALIZADO: 'finalizado',
  CANCELADO: 'cancelado',
};

const estadoInvalido = (estado: EstadoTorneo): ErrorApi =>
  new ErrorApi('ESTADO_INVALIDO', `No se puede hacer esto con el torneo ${nombres[estado]}.`);

// ADR-06: pasada la fecha de cierre la inscripción está cerrada, aunque lo guardado diga abierta.
export function estadoEfectivo(
  t: { estado: EstadoTorneo; inscripcionCierraEn: Date },
  ahora: Date,
): EstadoTorneo {
  return t.estado === 'INSCRIPCION_ABIERTA' && t.inscripcionCierraEn <= ahora
    ? 'INSCRIPCION_CERRADA'
    : t.estado;
}

// Devuelve el estado nuevo, o falla con ESTADO_INVALIDO si el diagrama no lo permite.
export function transicionar(estado: EstadoTorneo, transicion: Transicion): EstadoTorneo {
  const { desde, hacia } = transiciones[transicion];
  if (!(desde as readonly EstadoTorneo[]).includes(estado)) throw estadoInvalido(estado);
  return hacia;
}

export function controlarEdicion(estado: EstadoTorneo, campos: (keyof TorneoEdicion)[]): void {
  if (campos.some((c) => !editableEn[c].includes(estado))) throw estadoInvalido(estado);
}

// RF-16: las parejas se confirman y se desmarcan hasta que empieza el torneo.
export function controlarAntesDeEmpezar(estado: EstadoTorneo): void {
  if (!antesDeEmpezar.includes(estado)) throw estadoInvalido(estado);
}

import { aIsoArgentina, formatearArgentina } from '@padelpro/shared';
import type { EstadoTorneo, TipoTorneo } from '@padelpro/shared';

export const nombreEstado: Record<EstadoTorneo, string> = {
  BORRADOR: 'Borrador',
  INSCRIPCION_ABIERTA: 'Inscripción abierta',
  INSCRIPCION_CERRADA: 'Inscripción cerrada',
  EN_JUEGO: 'En juego',
  FINALIZADO: 'Finalizado',
  CANCELADO: 'Cancelado',
};

export const nombreTipo: Record<TipoTorneo, string> = {
  FEMENINO: 'Femenino',
  MASCULINO: 'Masculino',
  MIXTO: 'Mixto',
};

// Qué estados dejan cambiar cada dato: espejo de docs/api.md 2.5 (la API tiene la última palabra).
const ANTES_DE_EMPEZAR: readonly EstadoTorneo[] = [
  'BORRADOR',
  'INSCRIPCION_ABIERTA',
  'INSCRIPCION_CERRADA',
];
export const editable = (estado: EstadoTorneo) => ANTES_DE_EMPEZAR.includes(estado);
export const tipoYCircuitoEditables = (estado: EstadoTorneo) => estado === 'BORRADOR';
export const cierreEditable = (estado: EstadoTorneo) =>
  estado === 'BORRADOR' || estado === 'INSCRIPCION_ABIERTA';

/** De la API (cualquier zona) al valor de un <input type="datetime-local"> en hora argentina. */
export const aCampoFecha = (iso: string) => (iso ? aIsoArgentina(new Date(iso)).slice(0, 16) : '');

/** Del <input type="datetime-local"> a la API: la API exige zona, y la hora es siempre la argentina. */
export const deCampoFecha = (valor: string) =>
  valor ? `${valor.length === 16 ? `${valor}:00` : valor}-03:00` : '';

export const mostrarFecha = (iso: string) => formatearArgentina(new Date(iso));

/** Link público del torneo (la página es de P-06): solo el texto. */
export const linkPublico = (codigo: string) => `${window.location.origin}/t/${codigo}`;

import type { EstadoPareja } from '@padelpro/shared';
import { ErrorApi } from '../../common/error-api';

// RF-16 y RF-30: estado de la pareja al marcarla o desmarcarla, con `libres` contado con el torneo
// bloqueado. Repetir el pedido no cambia nada (EC-28). Desmarcada vuelve a ANOTADA y conserva su
// fecha de inscripción, así recupera su lugar en la lista.
export function estadoConfirmado(
  actual: EstadoPareja,
  confirmada: boolean,
  libres: number,
): EstadoPareja {
  if (actual !== 'ANOTADA' && actual !== 'CONFIRMADA') {
    throw new ErrorApi('ESTADO_INVALIDO', 'Esta pareja ya no está anotada en el torneo.');
  }
  if (!confirmada) return 'ANOTADA';
  if (actual === 'CONFIRMADA') return actual;
  if (libres <= 0) {
    throw new ErrorApi(
      'CUPO_COMPLETO',
      'El cupo está completo. Para confirmarla, dá de baja a otra pareja o subí el cupo.',
    );
  }
  return 'CONFIRMADA';
}

// CU-09: la pareja cargada a mano queda confirmada si hay lugar; si no, anotada al final (RF-30).
export const estadoCargada = (libres: number): EstadoPareja =>
  libres > 0 ? 'CONFIRMADA' : 'ANOTADA';

// RF-18 y CU-10: antes de empezar, la baja anula la pareja y libera su lugar. Repetirla no cambia
// nada (EC-28). Con el torneo en juego, la baja con W.O. (RETIRADA) la hace el fixture.
export function estadoDeBaja(actual: EstadoPareja): EstadoPareja {
  if (actual === 'RETIRADA') {
    throw new ErrorApi('ESTADO_INVALIDO', 'Esta pareja ya no está anotada en el torneo.');
  }
  return 'ANULADA';
}

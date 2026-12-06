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

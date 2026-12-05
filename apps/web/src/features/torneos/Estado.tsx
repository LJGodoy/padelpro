import type { EstadoTorneo } from '@padelpro/shared';
import { nombreEstado } from './etiquetas';

/** El estado va siempre con texto: el color solo refuerza (EC-41). */
export function Estado({ estado }: { estado: EstadoTorneo }) {
  const activo = estado === 'INSCRIPCION_ABIERTA';
  return (
    <span
      className={`inline-block rounded-md border border-verde-oscuro px-2.5 py-1 text-aclaracion font-bold ${activo ? 'bg-verde-oscuro text-blanco' : 'bg-blanco text-verde-oscuro'}`}
    >
      {nombreEstado[estado]}
    </span>
  );
}

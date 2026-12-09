import type { EstadoTorneo } from '@padelpro/shared';
import { nombreEstado } from './etiquetas';

// Cada estado tiene su marca además del texto: el color solo refuerza (EC-41).
const marca: Record<EstadoTorneo, string> = {
  BORRADOR: 'rounded-[1px] border-dashed border-tinta-2',
  INSCRIPCION_ABIERTA: 'rounded-full bg-pelota border-tinta',
  INSCRIPCION_CERRADA: 'rounded-full border-tinta',
  EN_JUEGO: 'rounded-full bg-azul border-azul shadow-[0_0_0_3px_rgb(29_71_179/0.18)]',
  FINALIZADO: 'rounded-[1px] border-tinta-2',
  CANCELADO: 'rounded-[1px] bg-rojo border-rojo',
};
const texto: Record<EstadoTorneo, string> = {
  BORRADOR: 'text-tinta-2',
  INSCRIPCION_ABIERTA: 'text-tinta',
  INSCRIPCION_CERRADA: 'text-tinta',
  EN_JUEGO: 'text-azul',
  FINALIZADO: 'text-tinta-2',
  CANCELADO: 'text-rojo',
};

export function Estado({ estado, className = '' }: { estado: EstadoTorneo; className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rotulo font-bold ${texto[estado]} ${className}`}
    >
      <span aria-hidden="true" className={`size-2 border-[1.5px] ${marca[estado]}`} />
      {nombreEstado[estado]}
    </span>
  );
}

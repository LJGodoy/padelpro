import type { ReactNode } from 'react';
import { Pelota } from './Pelota';

interface Jugado {
  ganador: 'a' | 'b';
  puntosA: number[];
  puntosB: number[];
}

interface Programado {
  dia: string;
  hora: string;
  cancha: string;
  /** Solo si el torneo usa varios complejos. */
  complejo?: string;
}

type Props = { parejaA: string; parejaB: string; grande?: boolean } & (
  { resultado: Jugado; programa?: never } | { programa: Programado; resultado?: never }
);

interface FilaProps {
  nombre: string;
  gana: boolean;
  grande: boolean;
  children: ReactNode;
}

function Fila({ nombre, gana, grande, children }: FilaProps) {
  return (
    <div
      className={`flex items-center justify-between gap-3 px-3.5 ${grande ? 'py-4' : 'py-2.5'} ${gana ? 'font-bold' : ''}`}
    >
      <span>{nombre}</span>
      <span
        className={`flex items-center gap-3 font-stretch-[85%] tabular-nums ${grande ? 'text-resultado-grande' : 'text-resultado'} ${gana ? 'font-extrabold' : ''}`}
      >
        {children}
      </span>
    </div>
  );
}

/** La cancha vista desde arriba: una pareja a cada lado de la red (la línea de puntos). */
export function CanchaConPartido({ parejaA, parejaB, grande = false, ...datos }: Props) {
  const { resultado, programa } = datos;
  const sets = (puntos: number[]) => puntos.map((p, i) => <span key={i}>{p}</span>);
  const pelota = <Pelota titulo="Ganadora" className="text-verde-oscuro" />;
  return (
    <div className="rounded-sm bg-cancha p-2.5 text-blanco">
      <div className="border-2 border-blanco">
        <Fila nombre={parejaA} gana={resultado?.ganador === 'a'} grande={grande}>
          {resultado ? (
            <>
              {resultado.ganador === 'a' && pelota}
              {sets(resultado.puntosA)}
            </>
          ) : (
            <span>
              {programa?.dia} {programa?.hora}
            </span>
          )}
        </Fila>
        <div className="border-t-4 border-dashed border-blanco" />
        <Fila nombre={parejaB} gana={resultado?.ganador === 'b'} grande={grande}>
          {resultado ? (
            <>
              {resultado.ganador === 'b' && pelota}
              {sets(resultado.puntosB)}
            </>
          ) : (
            <span>{programa?.cancha}</span>
          )}
        </Fila>
      </div>
      {programa?.complejo && <p className="mt-2 text-aclaracion">{programa.complejo}</p>}
    </div>
  );
}

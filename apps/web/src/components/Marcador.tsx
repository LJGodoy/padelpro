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

type Props = {
  parejaA: string;
  parejaB: string;
  /** Más alto, para la carga del resultado. */
  grande?: boolean;
  /** Arriba a la izquierda, por ejemplo "Partido 3" o "Final". */
  titulo?: ReactNode;
  /** Arriba a la derecha, por ejemplo "Sáb 08 · 10:00 · Cancha 1". */
  detalle?: ReactNode;
  /** Acciones al pie (Mover, Cargar resultado…). */
  children?: ReactNode;
} & ({ resultado: Jugado; programa?: never } | { programa: Programado; resultado?: never });

/**
 * El partido como un tablero: una fila por pareja, una columna por set.
 * El set lo marca en tinta quien lo ganó; la pelota va junto a la pareja ganadora.
 */
export function Marcador({
  parejaA,
  parejaB,
  grande = false,
  titulo,
  detalle,
  children,
  ...datos
}: Props) {
  const { resultado, programa } = datos;
  const alto = grande ? 'h-14' : 'h-10';
  const sets = resultado ? Math.max(resultado.puntosA.length, resultado.puntosB.length) : 0;

  const fila = (lado: 'a' | 'b') => {
    const nombre = lado === 'a' ? parejaA : parejaB;
    const gana = resultado?.ganador === lado;
    const mios = resultado ? (lado === 'a' ? resultado.puntosA : resultado.puntosB) : [];
    const otros = resultado ? (lado === 'a' ? resultado.puntosB : resultado.puntosA) : [];
    return (
      <div
        className={`flex items-stretch ${alto} ${lado === 'b' ? 'border-t border-dashed border-regla' : ''} ${gana ? 'bg-pelota-suave' : ''}`}
      >
        <span
          className={`flex min-w-0 flex-1 items-center gap-2 pl-3 pr-2 ${grande ? 'text-[1.0625rem]' : ''} ${gana ? 'font-bold' : ''}`}
        >
          {gana && <Pelota titulo="Ganadora" />}
          <span className="truncate">{nombre}</span>
        </span>
        {Array.from({ length: sets }, (_, i) => {
          const ganoSet = (mios[i] ?? 0) > (otros[i] ?? 0);
          return (
            <span
              key={i}
              className={`cifra grid w-9 place-items-center border-l border-regla-2 ${grande ? 'w-12 text-resultado-grande' : 'text-resultado'} ${ganoSet ? 'bg-tinta font-extrabold text-blanco' : 'text-tinta-2'}`}
            >
              {mios[i]}
            </span>
          );
        })}
      </div>
    );
  };

  return (
    <div className="overflow-hidden rounded-lg border border-regla bg-hoja">
      {(titulo || detalle) && (
        <div className="flex items-baseline justify-between gap-3 border-b border-regla-2 px-3 py-1.5 text-aclaracion text-tinta-2">
          <span className="rotulo shrink-0 font-bold whitespace-nowrap text-tinta">{titulo}</span>
          <span className="text-right">{detalle}</span>
        </div>
      )}
      <div className="flex">
        <div className="min-w-0 flex-1">
          {fila('a')}
          {fila('b')}
        </div>
        {programa && (
          <div className="grid w-24 shrink-0 place-content-center border-l border-regla-2 text-center leading-none">
            <span className="cifra text-[1.6rem] font-extrabold">{programa.hora}</span>
            <span className="rotulo mt-1 text-tinta-2">{programa.dia}</span>
          </div>
        )}
      </div>
      {programa && (
        <p className="border-t border-regla-2 px-3 py-1.5 text-aclaracion text-tinta-2">
          <span>{programa.cancha}</span>
          {programa.complejo && <span>{`, ${programa.complejo}`}</span>}
        </p>
      )}
      {children && (
        <div className="flex border-t border-regla-2 [&>*+*]:border-l [&>*+*]:border-regla-2">
          {children}
        </div>
      )}
    </div>
  );
}

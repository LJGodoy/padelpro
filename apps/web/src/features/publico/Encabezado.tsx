import type { ReactNode } from 'react';
import { CanchaPlano } from '../../components/CanchaPlano';
import { Marca } from '../../components/Marca';

interface Props {
  titulo: string;
  /** Línea chica sobre el título: circuito, categoría, tipo. */
  rotulo?: ReactNode;
  /** Imagen del torneo: va completa y sin recortar; con ella no se dibuja la cancha de fondo. */
  banner?: ReactNode;
  /** "angosto" para formularios; "amplio" para portada y circuito. */
  ancho?: 'angosto' | 'amplio';
  /** Debajo del título: la franja tipo entrada. */
  children?: ReactNode;
}

/** Encabezado azul hondo de las páginas públicas: marca, rótulo, nombre enorme y datos clave. */
export function EncabezadoPublico({ titulo, rotulo, banner, ancho = 'amplio', children }: Props) {
  const max = ancho === 'amplio' ? 'max-w-5xl' : 'max-w-xl';
  return (
    <header className="relative overflow-hidden bg-hondo text-blanco">
      {!banner && <CanchaPlano />}
      <div className={`relative mx-auto w-full ${max} px-5 pt-5 lg:px-8 lg:pt-7`}>
        <Marca />
      </div>
      {banner && <div className="relative mx-auto mt-4 w-full max-w-5xl">{banner}</div>}
      <div className={`relative mx-auto w-full ${max} px-5 pb-6 lg:px-8 lg:pb-8`}>
        {rotulo && (
          <p className={`rotulo text-azul-claro ${banner ? 'mt-5' : 'mt-12 lg:mt-16'}`}>{rotulo}</p>
        )}
        <h1
          tabIndex={-1}
          className={`titular text-[3.4rem] leading-[0.88] outline-none [overflow-wrap:anywhere] lg:text-[4.5rem] ${rotulo ? 'mt-2' : banner ? 'mt-5' : 'mt-12 lg:mt-16'}`}
        >
          {titulo}
        </h1>
        {children}
      </div>
    </header>
  );
}

export interface DatoEntrada {
  valor: ReactNode;
  etiqueta: ReactNode;
}

/** Franja tipo entrada: dos datos grandes separados por una línea, sobre el azul hondo. */
export function Entrada({ datos }: { datos: [DatoEntrada, DatoEntrada] }) {
  return (
    <dl className="mt-6 grid grid-cols-2 border-t border-blanco/30">
      {datos.map((d, i) => (
        <div
          key={i}
          className={`flex min-w-0 flex-col-reverse justify-end pt-3 ${i > 0 ? 'border-l border-blanco/30 pl-4' : 'pr-4'}`}
        >
          <dt className="mt-1 text-aclaracion text-azul-claro">{d.etiqueta}</dt>
          <dd className="cifra text-[1.3rem] font-bold leading-tight [overflow-wrap:anywhere] lg:text-[1.9rem]">
            {d.valor}
          </dd>
        </div>
      ))}
    </dl>
  );
}

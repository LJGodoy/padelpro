import type { ButtonHTMLAttributes } from 'react';

type Variante = 'principal' | 'secundario' | 'navegacion' | 'peligro';

const estilos: Record<Variante, string> = {
  principal: 'bg-fluo text-negro border-fluo',
  secundario: 'bg-blanco text-verde-oscuro border-verde-oscuro',
  navegacion: 'bg-negro text-blanco border-negro',
  peligro: 'bg-rojo text-blanco border-rojo',
};

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: Variante;
  enviando?: boolean;
}

// El tipo por defecto es "button": quien quiera enviar un formulario pasa type="submit".
export function Boton({
  variante = 'principal',
  enviando = false,
  disabled = false,
  type = 'button',
  className = '',
  children,
  ...resto
}: Props) {
  const inactivo = disabled || enviando;
  const aspecto = inactivo
    ? 'bg-desactivado text-secundario border-desactivado'
    : estilos[variante];
  return (
    <button
      type={type}
      disabled={inactivo}
      aria-busy={enviando || undefined}
      className={`flex min-h-[50px] w-full items-center justify-center rounded-lg border px-4 text-boton ${aspecto} ${className}`}
      {...resto}
    >
      {enviando ? 'Enviando…' : children}
    </button>
  );
}

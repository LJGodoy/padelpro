import type { ButtonHTMLAttributes } from 'react';

type Variante = 'principal' | 'secundario' | 'navegacion' | 'peligro';

// El principal lleva una sombra dura de tinta, como un sello: se hunde al tocarlo.
const estilos: Record<Variante, string> = {
  principal:
    'bg-pelota text-tinta border-tinta shadow-[0_3px_0_var(--color-tinta)] active:translate-y-[2px] active:shadow-[0_1px_0_var(--color-tinta)]',
  secundario: 'bg-transparent text-tinta border-tinta hover:bg-hoja',
  navegacion: 'bg-tinta text-blanco border-tinta hover:bg-[#2a2d33]',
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
    ? 'bg-apagado text-tinta-2 border-apagado cursor-not-allowed'
    : estilos[variante];
  return (
    <button
      type={type}
      disabled={inactivo}
      aria-busy={enviando || undefined}
      className={`flex min-h-[50px] w-full items-center justify-center gap-2 rounded-md border-[1.5px] px-4 text-boton transition-[transform,box-shadow,background-color] duration-100 ${aspecto} ${className}`}
      {...resto}
    >
      {enviando ? 'Enviando…' : children}
    </button>
  );
}

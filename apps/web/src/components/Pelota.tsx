interface Props {
  tamano?: number;
  /** Si se pasa, la pelota informa algo (por ejemplo "Ganadora"); si no, es decorativa. */
  titulo?: string;
  className?: string;
}

// Las costuras usan currentColor: blancas sobre verde, verde oscuro sobre fluo, según el contexto.
export function Pelota({ tamano = 18, titulo, className = '' }: Props) {
  return (
    <svg
      viewBox="-34 -34 68 68"
      width={tamano}
      height={tamano}
      role={titulo ? 'img' : undefined}
      aria-label={titulo}
      aria-hidden={titulo ? undefined : true}
      className={`shrink-0 ${className}`}
    >
      <circle r="33" fill="var(--color-fluo)" />
      <path
        d="M-24-22C-7-11-7 11-24 22M24-22C7-11 7 11 24 22"
        stroke="currentColor"
        strokeWidth="5"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  );
}

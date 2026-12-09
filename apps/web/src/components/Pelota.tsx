interface Props {
  tamano?: number;
  /** Si se pasa, la pelota informa algo (por ejemplo "Ganadora"); si no, es decorativa. */
  titulo?: string;
  className?: string;
}

// Pelota amarilla con borde de tinta: se lee igual sobre papel, sobre tinta y sobre azul hondo.
export function Pelota({ tamano = 12, titulo, className = '' }: Props) {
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
      <circle r="30" fill="var(--color-pelota)" stroke="var(--color-tinta)" strokeWidth="6" />
      {tamano > 24 && (
        <path
          d="M-21-19C-6-10-6 10-21 19M21-19C6-10 6 10 21 19"
          stroke="var(--color-tinta)"
          strokeWidth="4"
          fill="none"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

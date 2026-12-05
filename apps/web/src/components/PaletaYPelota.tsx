/** Dibujo de la portada de un torneo sin banner: paleta y pelota sobre la cancha. */
export function PaletaYPelota({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 210 190"
      aria-hidden="true"
      className={`block h-auto w-full bg-cancha ${className}`}
    >
      <path d="M0 172H210M134 172V0" stroke="#fff" strokeWidth="3" fill="none" />
      <g transform="translate(88 78) rotate(-24)">
        <path
          d="M0-72C44-72 60-37 53 0C47 28 24 42 13 62V112Q13 118 7 118H-7Q-13 118-13 112V62C-24 42-47 28-53 0C-60-37-44-72 0-72Z"
          fill="#000"
        />
        <path
          d="M-18-48h0M0-48h0M18-48h0M-27-31h0M-9-31h0M9-31h0M27-31h0M-34-14h0M-17-14h0M0-14h0M17-14h0M34-14h0M-27 3h0M-9 3h0M9 3h0M27 3h0"
          stroke="var(--color-cancha)"
          strokeWidth="7.5"
          strokeLinecap="round"
        />
        <path d="M0 27L12 49H-12Z" fill="var(--color-cancha)" />
      </g>
      <g transform="translate(160 122) rotate(28)">
        <circle r="30" fill="var(--color-fluo)" />
        <path
          d="M-22-20C-6-10-6 10-22 20M22-20C6-10 6 10 22 20"
          stroke="#fff"
          strokeWidth="4"
          fill="none"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

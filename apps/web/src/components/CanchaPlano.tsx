/** Las líneas de la cancha vistas desde arriba, de fondo para los encabezados en azul hondo. */
export function CanchaPlano({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 375 360"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    >
      <g fill="none" strokeWidth="1.5" vectorEffect="non-scaling-stroke">
        <rect x="22" y="-40" width="331" height="440" stroke="#3d5db0" opacity=".38" />
        <path d="M22 120H353M187.5 120V400" stroke="#3d5db0" opacity=".38" />
        <path
          d="M22 300H353"
          stroke="var(--color-azul-claro)"
          strokeDasharray="4 5"
          opacity=".22"
        />
      </g>
    </svg>
  );
}

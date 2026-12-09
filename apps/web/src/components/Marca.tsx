/** El nombre del producto con la pelota: encabezados, menú y portada. */
export function Marca({ className = '' }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-2 rotulo text-[0.95rem] font-extrabold tracking-[0.06em] ${className}`}
    >
      <span
        aria-hidden="true"
        className="size-[11px] rounded-full bg-pelota ring-[1.5px] ring-tinta"
      />
      PadelPro
    </span>
  );
}

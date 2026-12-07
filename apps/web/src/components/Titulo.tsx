import { useEffect } from 'react';

/** Título de la pestaña y foco en el h1 al llegar a la pantalla (WCAG 2.4.2). */
export function useTitulo(titulo: string) {
  useEffect(() => {
    document.title = `${titulo} · PadelPro`;
    // Sin pisar un foco que ya tiene dueño (un campo con autoFocus, un diálogo).
    if (document.activeElement === document.body || !document.activeElement) {
      document.querySelector<HTMLElement>('h1')?.focus();
    }
  }, [titulo]);
}

/** Para las pantallas que arman su contenido dentro de una función de render, donde no se puede usar el hook. */
export function Titulo({ texto }: { texto: string }) {
  useTitulo(texto);
  return null;
}

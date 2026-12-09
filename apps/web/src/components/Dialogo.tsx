import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';
import { Boton } from './Boton';

interface Props {
  abierto: boolean;
  titulo: string;
  /** Qué se va a perder si confirma (EC-40). */
  children: ReactNode;
  textoConfirmar: string;
  onConfirmar: () => void;
  onCancelar: () => void;
  enviando?: boolean;
  /** "peligro" (rojo) por defecto: usá "principal" si lo que se confirma no destruye nada. */
  variante?: 'peligro' | 'principal';
}

export function Dialogo({
  abierto,
  titulo,
  children,
  textoConfirmar,
  onConfirmar,
  onCancelar,
  enviando = false,
  variante = 'peligro',
}: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const idTitulo = useId();

  useEffect(() => {
    const dialogo = ref.current;
    if (!dialogo) return;
    if (abierto && !dialogo.open) dialogo.showModal();
    if (!abierto && dialogo.open) dialogo.close();
  }, [abierto]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={idTitulo}
      // Mientras se envía no se puede escapar; el cierre nativo (Esc) avisa al padre.
      onCancel={(e) => enviando && e.preventDefault()}
      onClose={() => abierto && onCancelar()}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-lg bg-blanco p-5 text-tinta backdrop:bg-tinta/60"
    >
      <h2 id={idTitulo} className="text-subtitulo">
        {titulo}
      </h2>
      <div className="mt-2">{children}</div>
      <div className="mt-5 grid gap-2.5">
        {/* Foco inicial en Cancelar: lo seguro ante algo que no se puede deshacer. */}
        <Boton variante="secundario" autoFocus disabled={enviando} onClick={onCancelar}>
          Cancelar
        </Boton>
        <Boton variante={variante} enviando={enviando} onClick={onConfirmar}>
          {textoConfirmar}
        </Boton>
      </div>
    </dialog>
  );
}

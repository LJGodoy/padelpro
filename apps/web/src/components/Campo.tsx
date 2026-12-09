import { useId } from 'react';
import type { InputHTMLAttributes } from 'react';

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  etiqueta: string;
  error?: string;
}

/** Clases de un campo de texto o lista desplegable, para los <select> que no pasan por Campo. */
export const claseCampo = (error?: boolean) =>
  `min-h-[50px] w-full rounded-md bg-blanco px-3 text-comun ${error ? 'border-2 border-rojo' : 'border border-borde hover:border-tinta'}`;

// Se usa con React Hook Form así: <Campo etiqueta="DNI" error={errors.dni?.message} {...register('dni')} />
export function Campo({ etiqueta, error, id, className = '', ...resto }: Props) {
  const idGenerado = useId();
  const idCampo = id ?? idGenerado;
  const idError = `${idCampo}-error`;
  return (
    <div>
      <label htmlFor={idCampo} className="mb-1.5 block text-aclaracion font-semibold">
        {etiqueta}
      </label>
      <input
        id={idCampo}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? idError : undefined}
        className={`${claseCampo(Boolean(error))} ${className}`}
        {...resto}
      />
      {error && (
        <p id={idError} role="alert" className="mt-1.5 text-aclaracion font-bold text-rojo">
          {error}
        </p>
      )}
    </div>
  );
}

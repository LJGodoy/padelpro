import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { mensajesZod, z } from '@padelpro/shared';
import { ErrorApi } from '../../api/cliente';
import { useTitulo } from '../../components/Titulo';

// Todos los formularios validan con esquemas de shared: sus mensajes salen en español de este mapa.
z.setErrorMap(mensajesZod);

export function Pantalla({ titulo, children }: { titulo: string; children: ReactNode }) {
  useTitulo(titulo);
  return (
    <main className="mx-auto w-full max-w-md px-5 py-6">
      <h1 tabIndex={-1} className="mb-5 outline-none text-titulo font-stretch-[112%]">
        {titulo}
      </h1>
      {children}
    </main>
  );
}

/** Enlace de texto de al menos 44 px de alto (EC-36). */
export function Enlace({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="inline-flex min-h-11 items-center font-bold underline">
      {children}
    </Link>
  );
}

/** Aviso de error del servidor: toma el foco al aparecer para que se anuncie y se lea (EC-41). */
export function AvisoError({ error, children }: { error: ErrorApi | null; children?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (error) ref.current?.focus();
  }, [error]);
  if (!error) return null;
  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="alert"
      className="mb-4 rounded-lg border-2 border-rojo p-3 text-rojo"
    >
      <p className="font-bold">{error.message}</p>
      {children}
    </div>
  );
}

/** Pasa el error a ErrorApi y marca cada campo que el servidor señala (VALIDACION). */
export function errorDeEnvio<T extends FieldValues>(
  e: unknown,
  setError: UseFormSetError<T>,
  campos: readonly string[],
): ErrorApi {
  const error =
    e instanceof ErrorApi
      ? e
      : new ErrorApi('ERROR_INTERNO', 'Algo salió mal. Probá de nuevo en unos minutos.');
  for (const d of error.details) {
    if (campos.includes(d.field)) setError(d.field as Path<T>, { message: d.message });
  }
  return error;
}

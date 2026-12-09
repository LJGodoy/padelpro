import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { mensajesZod, z } from '@padelpro/shared';
import { ErrorApi } from '../../api/cliente';
import { useTitulo } from '../../components/Titulo';

// Todos los formularios validan con esquemas de shared: sus mensajes salen en español de este mapa.
z.setErrorMap(mensajesZod);

interface PantallaProps {
  titulo: string;
  children: ReactNode;
  /** Arriba del título: de dónde viene la pantalla, con enlaces (reemplaza a los "Volver a…"). */
  miga?: ReactNode;
  /** A la derecha del título: la acción principal o un estado. */
  acciones?: ReactNode;
  /** Debajo del título: datos clave o pestañas, dentro de la franja del encabezado. */
  cabecera?: ReactNode;
  /** "angosto" para formularios; "ancho" para listas, tablas y el fixture. */
  ancho?: 'angosto' | 'ancho';
}

/** Encabezado de planilla en una franja clara y el contenido debajo. */
export function Pantalla({
  titulo,
  children,
  miga,
  acciones,
  cabecera,
  ancho = 'angosto',
}: PantallaProps) {
  useTitulo(titulo);
  const max = ancho === 'ancho' ? 'max-w-6xl' : 'max-w-xl';
  return (
    <main>
      <header className="border-b border-regla bg-hoja">
        <div className={`mx-auto w-full ${max} px-4 pt-5 pb-4 lg:px-8 lg:pt-7`}>
          {miga && (
            <nav aria-label="Ubicación" className="mb-2 text-aclaracion text-tinta-2">
              {miga}
            </nav>
          )}
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h1
              tabIndex={-1}
              className="min-w-0 text-titulo titular outline-none [overflow-wrap:anywhere] lg:text-[3rem]"
            >
              {titulo}
            </h1>
            {acciones && <div className="flex shrink-0 items-center gap-2">{acciones}</div>}
          </div>
          {cabecera}
        </div>
      </header>
      <div className={`mx-auto w-full ${max} px-4 py-5 lg:px-8 lg:py-7`}>{children}</div>
    </main>
  );
}

/** Enlace de miga: subrayado fino, se separa con " / ". */
export function Miga({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="inline-flex min-h-11 items-center underline decoration-regla underline-offset-4 hover:text-tinta hover:decoration-tinta lg:min-h-0"
    >
      {children}
    </Link>
  );
}

/** Enlace de texto de al menos 44 px de alto (EC-36). */
export function Enlace({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="inline-flex min-h-11 items-center font-semibold underline decoration-tinta/40 underline-offset-4 hover:decoration-tinta"
    >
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
      className="mb-4 rounded-md border-2 border-rojo bg-blanco p-3 text-rojo"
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

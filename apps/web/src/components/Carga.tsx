import type { ReactNode } from 'react';
import { Boton } from './Boton';

// Forma mínima de lo que devuelve useQuery de TanStack Query (EC-42).
interface Consulta<T> {
  isPending: boolean;
  isError: boolean;
  isFetching: boolean;
  data: T | undefined;
  refetch: () => unknown;
}

interface Props<T> {
  consulta: Consulta<T>;
  /** Mensaje cuando la lista llega sin elementos. */
  vacio: ReactNode;
  children: (datos: T) => ReactNode;
}

/** Resuelve los cuatro estados de EC-37: cargando, vacío, con error (reintentar) y con datos. */
export function Carga<T>({ consulta, vacio, children }: Props<T>) {
  if (consulta.isPending) {
    return (
      <div role="status" className="py-4">
        <p className="text-aclaracion text-tinta-2">Cargando…</p>
        <div className="mt-3 grid gap-2.5 motion-safe:animate-pulse" aria-hidden="true">
          <div className="h-14 rounded-lg bg-apagado" />
          <div className="h-14 rounded-lg bg-apagado" />
          <div className="h-14 rounded-lg bg-apagado" />
        </div>
      </div>
    );
  }
  if (consulta.isError || consulta.data === undefined) {
    return (
      <div role="alert" className="rounded-lg border-2 border-rojo bg-blanco p-4 text-tinta">
        <p className="font-bold text-rojo">No pudimos cargar los datos.</p>
        <p className="mt-1">Revisá tu conexión y probá de nuevo.</p>
        <Boton
          variante="secundario"
          className="mt-3"
          disabled={consulta.isFetching}
          onClick={() => void consulta.refetch()}
        >
          {consulta.isFetching ? 'Reintentando…' : 'Reintentar'}
        </Boton>
      </div>
    );
  }
  if (Array.isArray(consulta.data) && consulta.data.length === 0) {
    return (
      <p className="rounded-lg border-[1.5px] border-dashed border-regla p-6 text-center text-tinta-2">
        {vacio}
      </p>
    );
  }
  return <>{children(consulta.data)}</>;
}

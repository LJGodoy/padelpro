import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorApi } from '../../api/cliente';
import { Boton } from '../../components/Boton';
import { Carga } from '../../components/Carga';
import { Dialogo } from '../../components/Dialogo';
import { Pantalla } from '../cuentas/formulario';
import { useUsuario } from '../cuentas/Sesion';
import { TAMANO_PAGINA, cambiarSuspension, listarDuenos } from './api';
import type { CuentaDueno } from './api';

const aErrorApi = (e: unknown) =>
  e instanceof ErrorApi ? e : new ErrorApi('ERROR_INTERNO', 'Algo salió mal. Probá de nuevo.');
const nombreDe = (c: CuentaDueno) => [c.nombre, c.apellido].filter(Boolean).join(' ');

function Cuentas() {
  const cliente = useQueryClient();
  const [pagina, setPagina] = useState(1);
  const [elegida, setElegida] = useState<CuentaDueno | null>(null);
  const consulta = useQuery({
    queryKey: ['admin-duenos', pagina],
    queryFn: () => listarDuenos(pagina),
    placeholderData: keepPreviousData,
  });
  const cambio = useMutation({
    mutationFn: (c: CuentaDueno) => cambiarSuspension(c.id, !c.suspendidoEn),
    onSuccess: () => {
      setElegida(null);
      void cliente.invalidateQueries({ queryKey: ['admin-duenos'] });
    },
  });
  const cerrarDialogo = () => {
    setElegida(null);
    cambio.reset();
  };
  const suspende = !elegida?.suspendidoEn;
  const totalPaginas = Math.max(1, Math.ceil((consulta.data?.total ?? 0) / TAMANO_PAGINA));

  return (
    <>
      <Carga consulta={{ ...consulta, data: consulta.data?.data }} vacio="Todavía no hay dueños.">
        {(cuentas) => (
          <div className="mb-5 overflow-hidden rounded-lg border border-regla bg-hoja">
            <div
              aria-hidden="true"
              className="rotulo hidden grid-cols-[minmax(0,1fr)_9rem_9rem] gap-4 border-b-2 border-tinta px-4 py-2 text-tinta-2 sm:grid"
            >
              <span>Dueño</span>
              <span>Estado</span>
              <span />
            </div>
            <ul>
              {cuentas.map((c) => (
                <li
                  key={c.id}
                  className="grid gap-x-4 gap-y-2 border-t border-regla px-4 py-3 first:border-t-0 sm:grid-cols-[minmax(0,1fr)_9rem_9rem] sm:items-center"
                >
                  <div className="min-w-0">
                    <h2 className="titular text-[1.375rem]">{nombreDe(c)}</h2>
                    {c.email && <p className="break-all text-tinta-2">{c.email}</p>}
                  </div>
                  <p
                    className={`inline-flex items-center gap-1.5 rotulo font-bold ${c.suspendidoEn ? 'text-rojo' : 'text-tinta-2'}`}
                  >
                    <span
                      aria-hidden="true"
                      className={`size-2 border-[1.5px] ${c.suspendidoEn ? 'border-rojo bg-rojo' : 'rounded-full border-tinta-2'}`}
                    />
                    {c.suspendidoEn ? 'Suspendida' : 'Activa'}
                  </p>
                  <Boton
                    variante="secundario"
                    className="min-h-11 text-[0.9rem] sm:min-h-10"
                    aria-label={`${c.suspendidoEn ? 'Reactivar' : 'Suspender'} a ${nombreDe(c)}`}
                    onClick={() => setElegida(c)}
                  >
                    {c.suspendidoEn ? 'Reactivar' : 'Suspender'}
                  </Boton>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Carga>
      {totalPaginas > 1 && (
        <div className="mx-auto grid max-w-md grid-cols-[1fr_auto_1fr] items-center gap-3">
          <Boton variante="secundario" disabled={pagina <= 1} onClick={() => setPagina(pagina - 1)}>
            Anterior
          </Boton>
          <p className="cifra text-center font-semibold">
            Página {pagina} de {totalPaginas}
          </p>
          <Boton
            variante="secundario"
            disabled={pagina >= totalPaginas}
            onClick={() => setPagina(pagina + 1)}
          >
            Siguiente
          </Boton>
        </div>
      )}
      <Dialogo
        abierto={elegida !== null}
        titulo={suspende ? '¿Suspender esta cuenta?' : '¿Reactivar esta cuenta?'}
        textoConfirmar={suspende ? 'Suspender cuenta' : 'Reactivar cuenta'}
        variante={suspende ? 'peligro' : 'principal'}
        enviando={cambio.isPending}
        onConfirmar={() => elegida && cambio.mutate(elegida)}
        onCancelar={cerrarDialogo}
      >
        {elegida && (
          <>
            <p>
              {suspende
                ? `${nombreDe(elegida)} no va a poder ingresar: se cierran sus sesiones y sus inscripciones abiertas. Sus torneos y rankings siguen visibles.`
                : `${nombreDe(elegida)} va a poder ingresar de nuevo. Las inscripciones que se cerraron no se reabren solas.`}
            </p>
            {cambio.error && (
              <p role="alert" className="mt-2 font-bold text-rojo">
                {aErrorApi(cambio.error).message}
              </p>
            )}
          </>
        )}
      </Dialogo>
    </>
  );
}

/** RF-29: solo el administrador general ve las cuentas de los dueños. */
export function Admin() {
  const usuario = useUsuario();
  if (usuario?.rol !== 'ADMIN') {
    return (
      <Pantalla titulo="Sin acceso">
        <p className="rounded-lg border-[1.5px] border-dashed border-regla p-6 text-center">
          No tenés acceso a esta pantalla.
        </p>
      </Pantalla>
    );
  }
  return (
    <Pantalla titulo="Cuentas de los dueños" ancho="ancho">
      <Cuentas />
    </Pantalla>
  );
}

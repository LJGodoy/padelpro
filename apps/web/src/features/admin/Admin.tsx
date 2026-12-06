import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorApi } from '../../api/cliente';
import { Boton } from '../../components/Boton';
import { Carga } from '../../components/Carga';
import { Dialogo } from '../../components/Dialogo';
import { Enlace, Pantalla } from '../cuentas/formulario';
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
          <ul className="mb-4 grid gap-3">
            {cuentas.map((c) => (
              <li key={c.id} className="rounded-lg border border-linea p-4">
                <h2 className="text-subtitulo">{nombreDe(c)}</h2>
                {c.email && <p className="break-all">{c.email}</p>}
                <p className={c.suspendidoEn ? 'font-bold text-rojo' : 'text-secundario'}>
                  {c.suspendidoEn ? 'Suspendida' : 'Activa'}
                </p>
                <Boton
                  variante="secundario"
                  className="mt-3"
                  aria-label={`${c.suspendidoEn ? 'Reactivar' : 'Suspender'} a ${nombreDe(c)}`}
                  onClick={() => setElegida(c)}
                >
                  {c.suspendidoEn ? 'Reactivar' : 'Suspender'}
                </Boton>
              </li>
            ))}
          </ul>
        )}
      </Carga>
      {totalPaginas > 1 && (
        <div className="mb-4 grid grid-cols-2 gap-2.5">
          <Boton variante="secundario" disabled={pagina <= 1} onClick={() => setPagina(pagina - 1)}>
            Anterior
          </Boton>
          <Boton
            variante="secundario"
            disabled={pagina >= totalPaginas}
            onClick={() => setPagina(pagina + 1)}
          >
            Siguiente
          </Boton>
          <p className="col-span-2 text-center text-aclaracion">
            Página {pagina} de {totalPaginas}
          </p>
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
        <p className="mb-4">No tenés acceso a esta pantalla.</p>
        <Enlace to="/panel">Volver al panel</Enlace>
      </Pantalla>
    );
  }
  return (
    <Pantalla titulo="Cuentas de los dueños">
      <Cuentas />
      <Enlace to="/panel">Volver al panel</Enlace>
    </Pantalla>
  );
}

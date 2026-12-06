import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useParams } from 'react-router';
import { ErrorApi } from '../../api/cliente';
import { Boton } from '../../components/Boton';
import { Carga } from '../../components/Carga';
import { Dialogo } from '../../components/Dialogo';
import { AvisoError, Enlace, Pantalla } from '../cuentas/formulario';
import { verTorneo } from '../torneos/api';
import { cerrarInscripcion, confirmarPareja, listarParejas } from './api';
import type { Pareja } from './api';

const aErrorApi = (e: unknown) =>
  e instanceof ErrorApi ? e : new ErrorApi('ERROR_INTERNO', 'Algo salió mal. Probá de nuevo.');

/** RF-19 y RF-30: una pareja con los teléfonos para contactarla y la confirmación con un toque. */
function FilaPareja({
  pareja,
  numero,
  torneoId,
}: {
  pareja: Pareja;
  numero: number;
  torneoId: string;
}) {
  const cliente = useQueryClient();
  const confirmada = pareja.estado === 'CONFIRMADA';
  const cambiable = confirmada || pareja.estado === 'ANOTADA';
  const cambio = useMutation({
    mutationFn: () => confirmarPareja(pareja.id, !confirmada),
    onSuccess: (nueva) => {
      cliente.setQueryData<Pareja[]>(['parejas', torneoId], (lista) =>
        lista?.map((p) => (p.id === nueva.id ? nueva : p)),
      );
      void cliente.invalidateQueries({ queryKey: ['torneo', torneoId] });
    },
    // Con ESTADO_INVALIDO el torneo ya cambió de estado: se vuelve a leer.
    onError: (e) => {
      if (aErrorApi(e).code === 'ESTADO_INVALIDO') {
        void cliente.invalidateQueries({ queryKey: ['parejas', torneoId] });
      }
    },
  });
  const apellidos = pareja.jugadores.map((j) => j.jugador.apellido).join(' y ');
  return (
    <li className="border-t border-linea py-3 first:border-t-0">
      <div className="flex items-center justify-between gap-3">
        <b>
          {numero}. {apellidos}
        </b>
        {cambiable ? (
          <button
            type="button"
            aria-pressed={confirmada}
            aria-label={`${confirmada ? 'Desmarcar' : 'Confirmar'} a ${apellidos}`}
            disabled={cambio.isPending}
            onClick={() => cambio.mutate()}
            className={`min-h-11 shrink-0 rounded-lg border border-verde-oscuro px-3 text-boton disabled:opacity-60 ${confirmada ? 'bg-verde-oscuro text-blanco' : 'bg-fluo text-negro'}`}
          >
            {confirmada ? 'Confirmada' : 'Confirmar'}
          </button>
        ) : (
          <span className="text-secundario">
            {pareja.estado === 'RETIRADA' ? 'Retirada' : 'Anulada'}
          </span>
        )}
      </div>
      {cambio.error && (
        <p role="alert" className="mt-2 font-bold text-rojo">
          {aErrorApi(cambio.error).message}
        </p>
      )}
      <ul className="mt-1">
        {pareja.jugadores.map(({ jugador, pago }) => (
          <li key={jugador.id} className="flex items-center justify-between gap-3">
            <span className="min-w-0">
              {jugador.nombre} {jugador.apellido}
              <a
                href={`tel:${jugador.telefono}`}
                className="ml-2 inline-flex min-h-11 items-center text-verde-oscuro underline"
              >
                {jugador.telefono}
              </a>
            </span>
            <span
              className={`shrink-0 text-aclaracion ${pago ? 'font-bold text-verde-oscuro' : 'text-secundario'}`}
            >
              {pago ? 'Pagó' : 'Falta pagar'}
            </span>
          </li>
        ))}
      </ul>
    </li>
  );
}

/** CU-11: cierra la inscripción antes de la fecha. Las parejas anotadas no cambian. */
function CerrarInscripcion({ torneoId }: { torneoId: string }) {
  const cliente = useQueryClient();
  const [abierto, setAbierto] = useState(false);
  const cierre = useMutation({
    mutationFn: () => cerrarInscripcion(torneoId),
    onSuccess: (torneo) => {
      cliente.setQueryData(['torneo', torneoId], torneo);
      setAbierto(false);
    },
    onError: (e) => {
      if (aErrorApi(e).code === 'ESTADO_INVALIDO') {
        void cliente.invalidateQueries({ queryKey: ['torneo', torneoId] });
      }
    },
  });
  const cerrar = () => {
    setAbierto(false);
    cierre.reset();
  };
  return (
    <>
      <Boton variante="secundario" className="mt-5" onClick={() => setAbierto(true)}>
        Cerrar inscripción
      </Boton>
      <Dialogo
        abierto={abierto}
        titulo="¿Cerrar la inscripción?"
        textoConfirmar="Cerrar inscripción"
        variante="principal"
        enviando={cierre.isPending}
        onConfirmar={() => cierre.mutate()}
        onCancelar={cerrar}
      >
        <AvisoError error={cierre.error && aErrorApi(cierre.error)} />
        <p>
          Nadie más se puede anotar por el link. Las parejas anotadas siguen ahí y podés
          confirmarlas hasta que empiece el torneo.
        </p>
      </Dialogo>
    </>
  );
}

/** /torneos/:id/inscriptos: parejas por orden de inscripción, confirmación y cupo. */
export function Inscriptos() {
  const { id = '' } = useParams();
  const torneo = useQuery({ queryKey: ['torneo', id], queryFn: () => verTorneo(id) });
  const parejas = useQuery({ queryKey: ['parejas', id], queryFn: () => listarParejas(id) });
  const confirmadas = parejas.data?.filter((p) => p.estado === 'CONFIRMADA').length ?? 0;
  return (
    <Pantalla titulo="Inscriptos">
      <nav className="mb-3 grid justify-items-start">
        <Enlace to={`/torneos/${id}`}>Volver al torneo</Enlace>
      </nav>
      {torneo.data && (
        <>
          <p className="font-bold">{torneo.data.nombre}</p>
          <p role="status">
            {confirmadas} confirmadas de {torneo.data.cupoParejas}
          </p>
        </>
      )}
      <div className="mt-3">
        <Carga consulta={parejas} vacio="Todavía no se anotó ninguna pareja.">
          {(lista) => (
            <ol>
              {lista.map((p, i) => (
                <FilaPareja key={p.id} pareja={p} numero={i + 1} torneoId={id} />
              ))}
            </ol>
          )}
        </Carga>
      </div>
      {torneo.data?.estado === 'INSCRIPCION_ABIERTA' && <CerrarInscripcion torneoId={id} />}
    </Pantalla>
  );
}

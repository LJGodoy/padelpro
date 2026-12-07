import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useParams } from 'react-router';
import { ErrorApi } from '../../api/cliente';
import { Boton } from '../../components/Boton';
import { Carga } from '../../components/Carga';
import { Dialogo } from '../../components/Dialogo';
import { AvisoError, Enlace, Pantalla } from '../cuentas/formulario';
import { verTorneo } from '../torneos/api';
import { editable } from '../torneos/etiquetas';
import { CargaManual } from './CargaManual';
import {
  cerrarInscripcion,
  confirmarPareja,
  darDeBajaPareja,
  listarParejas,
  marcarPago,
} from './api';
import type { Pareja } from './api';

const aErrorApi = (e: unknown) =>
  e instanceof ErrorApi ? e : new ErrorApi('ERROR_INTERNO', 'Algo salió mal. Probá de nuevo.');

/** CU-10: da de baja una pareja, con confirmación. Con el torneo en juego pierde por W.O. lo que le queda. */
function BajaPareja({
  pareja,
  apellidos,
  torneoId,
  enJuego,
}: {
  pareja: Pareja;
  apellidos: string;
  torneoId: string;
  enJuego: boolean;
}) {
  const cliente = useQueryClient();
  const [abierto, setAbierto] = useState(false);
  const baja = useMutation({
    mutationFn: () => darDeBajaPareja(pareja.id),
    onSuccess: () => {
      setAbierto(false);
      void cliente.invalidateQueries({ queryKey: ['parejas', torneoId] });
      void cliente.invalidateQueries({ queryKey: ['torneo', torneoId] });
      void cliente.invalidateQueries({ queryKey: ['fixture', torneoId] });
    },
    onError: (e) => {
      if (aErrorApi(e).code === 'ESTADO_INVALIDO') {
        void cliente.invalidateQueries({ queryKey: ['torneo', torneoId] });
      }
    },
  });
  const cerrar = () => {
    setAbierto(false);
    baja.reset();
  };
  return (
    <>
      <button
        type="button"
        aria-label={`Dar de baja a ${apellidos}`}
        onClick={() => setAbierto(true)}
        className="mt-1 min-h-11 text-rojo underline"
      >
        Dar de baja
      </button>
      <Dialogo
        abierto={abierto}
        titulo="¿Dar de baja la pareja?"
        textoConfirmar="Dar de baja"
        enviando={baja.isPending}
        onConfirmar={() => baja.mutate()}
        onCancelar={cerrar}
      >
        <AvisoError error={baja.error && aErrorApi(baja.error)} />
        {enJuego ? (
          <p>
            El torneo ya empezó: {apellidos} pierde por W.O. todos los partidos que le quedan. Esto
            no se puede deshacer.
          </p>
        ) : (
          <p>{apellidos} sale de la lista y se libera su lugar. Esto no se puede deshacer.</p>
        )}
      </Dialogo>
    </>
  );
}

/** RF-19 y RF-30: una pareja con los teléfonos para contactarla y la confirmación con un toque. */
function FilaPareja({
  pareja,
  numero,
  torneoId,
  puedeBaja,
  puedeReemplazar,
  enJuego,
}: {
  pareja: Pareja;
  numero: number;
  torneoId: string;
  puedeBaja: boolean;
  puedeReemplazar: boolean;
  enJuego: boolean;
}) {
  const cliente = useQueryClient();
  const [reemplazando, setReemplazando] = useState(false);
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
  const cambioPago = useMutation({
    mutationFn: ({ jugadorId, pagado }: { jugadorId: string; pagado: boolean }) =>
      marcarPago(pareja.id, jugadorId, pagado),
    onSuccess: (_, { jugadorId, pagado }) =>
      cliente.setQueryData<Pareja[]>(['parejas', torneoId], (lista) =>
        lista?.map((p) =>
          p.id === pareja.id
            ? {
                ...p,
                jugadores: p.jugadores.map((j) =>
                  j.jugador.id === jugadorId ? { ...j, pago: pagado } : j,
                ),
              }
            : p,
        ),
      ),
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
          <li key={jugador.id} className="flex flex-wrap items-center justify-between gap-x-3">
            <span className="min-w-0">
              {jugador.nombre} {jugador.apellido}
              <a
                href={`tel:${jugador.telefono}`}
                className="ml-2 inline-flex min-h-11 items-center text-verde-oscuro underline"
              >
                {jugador.telefono}
              </a>
            </span>
            {cambiable ? (
              <button
                type="button"
                aria-pressed={pago}
                aria-label={`Pago de ${jugador.nombre} ${jugador.apellido}`}
                disabled={cambioPago.isPending}
                onClick={() => cambioPago.mutate({ jugadorId: jugador.id, pagado: !pago })}
                className={`min-h-11 shrink-0 rounded-lg border border-verde-oscuro px-3 text-aclaracion disabled:opacity-60 ${pago ? 'bg-verde-oscuro font-bold text-blanco' : 'bg-blanco text-verde-oscuro'}`}
              >
                {pago ? 'Pagó' : 'Falta pagar'}
              </button>
            ) : (
              <span className="shrink-0 text-aclaracion text-secundario">
                {pago ? 'Pagó' : 'Falta pagar'}
              </span>
            )}
            {cambioPago.error && cambioPago.variables?.jugadorId === jugador.id && (
              <p role="alert" className="basis-full font-bold text-rojo">
                {aErrorApi(cambioPago.error).message}
              </p>
            )}
          </li>
        ))}
      </ul>
      {cambiable && !reemplazando && (
        <div className="flex flex-wrap gap-x-5">
          {puedeReemplazar && (
            <button
              type="button"
              aria-label={`Reemplazar a ${apellidos}`}
              onClick={() => setReemplazando(true)}
              className="mt-1 min-h-11 text-verde-oscuro underline"
            >
              Reemplazar
            </button>
          )}
          {puedeBaja && (
            <BajaPareja
              pareja={pareja}
              apellidos={apellidos}
              torneoId={torneoId}
              enJuego={enJuego}
            />
          )}
        </div>
      )}
      {reemplazando && (
        <CargaManual
          torneoId={torneoId}
          reemplazoDe={pareja.id}
          alTerminar={() => setReemplazando(false)}
        />
      )}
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
  const antesDeEmpezar = !!torneo.data && editable(torneo.data.estado);
  const enJuego = torneo.data?.estado === 'EN_JUEGO';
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
                <FilaPareja
                  key={p.id}
                  pareja={p}
                  numero={i + 1}
                  torneoId={id}
                  puedeBaja={antesDeEmpezar || enJuego}
                  puedeReemplazar={(antesDeEmpezar || enJuego) && !p.jugo}
                  enJuego={enJuego}
                />
              ))}
            </ol>
          )}
        </Carga>
      </div>
      {antesDeEmpezar && torneo.data?.estado !== 'BORRADOR' && <CargaManual torneoId={id} />}
      {torneo.data?.estado === 'INSCRIPCION_ABIERTA' && <CerrarInscripcion torneoId={id} />}
    </Pantalla>
  );
}

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useParams } from 'react-router';
import { ErrorApi } from '../../api/cliente';
import { Boton } from '../../components/Boton';
import { Carga } from '../../components/Carga';
import { Dialogo } from '../../components/Dialogo';
import { AvisoError, Miga, Pantalla } from '../cuentas/formulario';
import { verTorneo } from '../torneos/api';
import { editable } from '../torneos/etiquetas';
import { PestanasTorneo } from '../torneos/Pestanas';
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
        className="min-h-11 flex-1 px-4 font-semibold text-rojo hover:bg-papel"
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
    <li className="flex flex-col rounded-lg border border-regla bg-hoja">
      <div className="flex items-start justify-between gap-3 p-4 pb-2">
        <b className="cifra min-w-0 text-[1.35rem] font-extrabold leading-tight [overflow-wrap:anywhere]">
          {numero}. {apellidos}
        </b>
        {cambiable ? (
          <button
            type="button"
            aria-pressed={confirmada}
            aria-label={`${confirmada ? 'Desmarcar' : 'Confirmar'} a ${apellidos}`}
            disabled={cambio.isPending}
            onClick={() => cambio.mutate()}
            className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-md border-[1.5px] border-tinta px-3 text-[0.9rem] font-bold disabled:opacity-60 ${confirmada ? 'bg-tinta text-blanco' : 'bg-pelota text-tinta'}`}
          >
            <span
              aria-hidden="true"
              className={`size-2.5 border-[1.5px] ${confirmada ? 'border-pelota bg-pelota' : 'border-dashed border-tinta'}`}
            />
            {confirmada ? 'Confirmada' : 'Confirmar'}
          </button>
        ) : (
          <span className="inline-flex shrink-0 items-center gap-1.5 rotulo font-bold text-tinta-2">
            <span
              aria-hidden="true"
              className={`size-2 border-[1.5px] ${pareja.estado === 'RETIRADA' ? 'border-rojo bg-rojo' : 'border-dashed border-tinta-2'}`}
            />
            {pareja.estado === 'RETIRADA' ? 'Retirada' : 'Anulada'}
          </span>
        )}
      </div>
      {cambio.error && (
        <p role="alert" className="mx-4 mb-2 font-bold text-rojo">
          {aErrorApi(cambio.error).message}
        </p>
      )}
      <ul className="flex-1 px-4 pb-3">
        {pareja.jugadores.map(({ jugador, pago }) => (
          <li
            key={jugador.id}
            className="flex flex-wrap items-center justify-between gap-x-3 border-t border-regla-2 py-1"
          >
            <span className="flex min-w-0 flex-col sm:flex-row sm:items-center sm:gap-3">
              {jugador.nombre} {jugador.apellido}
              <a
                href={`tel:${jugador.telefono}`}
                className="cifra inline-flex min-h-11 items-center text-tinta-2 underline decoration-regla underline-offset-4 hover:text-tinta hover:decoration-tinta"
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
                className={`min-h-11 shrink-0 rounded-md border-[1.5px] border-tinta px-3 text-aclaracion disabled:opacity-60 ${pago ? 'bg-tinta font-bold text-blanco' : 'border-dashed bg-blanco text-tinta'}`}
              >
                {pago ? 'Pagó' : 'Falta pagar'}
              </button>
            ) : (
              <span className="shrink-0 text-aclaracion text-tinta-2">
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
      {cambiable && !reemplazando && (puedeReemplazar || puedeBaja) && (
        <div className="flex divide-x divide-regla-2 border-t border-regla-2">
          {puedeReemplazar && (
            <button
              type="button"
              aria-label={`Reemplazar a ${apellidos}`}
              onClick={() => setReemplazando(true)}
              className="min-h-11 flex-1 px-4 font-semibold hover:bg-papel"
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
      <Boton
        variante="secundario"
        className="min-h-10! w-auto! px-3.5 text-[0.9rem]"
        onClick={() => setAbierto(true)}
      >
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
  const circuitoId = torneo.data?.circuitoId;
  return (
    <Pantalla
      titulo="Inscriptos"
      ancho="ancho"
      miga={
        <>
          <Miga to="/panel">Mis circuitos</Miga>
          {circuitoId && (
            <>
              {' '}
              / <Miga to={`/circuitos/${circuitoId}`}>Torneos</Miga>
            </>
          )}
          {torneo.data && (
            <>
              {' '}
              / <Miga to={`/torneos/${id}`}>{torneo.data.nombre}</Miga>
            </>
          )}
        </>
      }
      acciones={
        torneo.data?.estado === 'INSCRIPCION_ABIERTA' && <CerrarInscripcion torneoId={id} />
      }
      cabecera={
        <>
          {torneo.data && (
            <div className="mt-4">
              <p role="status" className="text-subtitulo">
                <span className="cifra text-[2rem] font-extrabold leading-none">{confirmadas}</span>{' '}
                confirmadas de {torneo.data.cupoParejas}
              </p>
              <div
                aria-hidden="true"
                className="mt-2 h-1.5 max-w-xs overflow-hidden rounded-full bg-regla-2"
              >
                <div
                  className="h-full bg-tinta"
                  style={{
                    width: `${Math.min(100, (confirmadas / Math.max(1, torneo.data.cupoParejas)) * 100)}%`,
                  }}
                />
              </div>
            </div>
          )}
          <PestanasTorneo id={id} />
        </>
      }
    >
      <Carga consulta={parejas} vacio="Todavía no se anotó ninguna pareja.">
        {(lista) => (
          <ol className="grid gap-3 md:grid-cols-2">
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
      {antesDeEmpezar && torneo.data?.estado !== 'BORRADOR' && <CargaManual torneoId={id} />}
    </Pantalla>
  );
}

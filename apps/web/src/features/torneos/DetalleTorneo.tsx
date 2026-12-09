import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useParams } from 'react-router';
import { abrirInscripcionSchema } from '@padelpro/shared';
import type { Torneo } from '@padelpro/shared';
import { ErrorApi } from '../../api/cliente';
import { Boton } from '../../components/Boton';
import { Campo } from '../../components/Campo';
import { Carga } from '../../components/Carga';
import { Dialogo } from '../../components/Dialogo';
import { AvisoError, Enlace, Miga, Pantalla } from '../cuentas/formulario';
import { abrirInscripcion, cancelarTorneo, verTorneo } from './api';
import { Banner } from './Banner';
import { Estado } from './Estado';
import {
  deCampoFecha,
  editable,
  linkPublico,
  mostrarFecha,
  nombreEstado,
  nombreTipo,
} from './etiquetas';
import { FormTorneoCargado } from './FormTorneo';
import { PestanasTorneo } from './Pestanas';

/** CU-05 paso 5: abre (o reabre) la inscripción tras confirmar; si la fecha de cierre ya pasó, pide otra. */
function AbrirInscripcion({ torneo, deshabilitado }: { torneo: Torneo; deshabilitado: boolean }) {
  const cliente = useQueryClient();
  const [abierto, setAbierto] = useState(false);
  const [fecha, setFecha] = useState('');
  const [errorFecha, setErrorFecha] = useState<string>();
  const [error, setError] = useState<ErrorApi | null>(null);
  const [enviando, setEnviando] = useState(false);
  const reabre = torneo.estado === 'INSCRIPCION_CERRADA';
  const pideFecha = Date.parse(torneo.inscripcionCierraEn) <= Date.now();

  const cerrar = () => {
    setAbierto(false);
    setError(null);
    setErrorFecha(undefined);
  };
  const confirmar = async () => {
    setError(null);
    // Sin fecha el esquema fallaría con un mensaje de formato: acá se dice qué falta.
    if (pideFecha && !fecha) {
      setErrorFecha('Ingresá hasta cuándo se pueden inscribir.');
      return;
    }
    const datos = abrirInscripcionSchema.safeParse(
      pideFecha ? { inscripcionCierraEn: deCampoFecha(fecha) } : {},
    );
    if (!datos.success) {
      setErrorFecha(datos.error.issues[0]?.message);
      return;
    }
    setErrorFecha(undefined);
    setEnviando(true);
    try {
      const nuevo = await abrirInscripcion(torneo.id, datos.data);
      cliente.setQueryData(['torneo', torneo.id], nuevo);
      await cliente.invalidateQueries({ queryKey: ['torneos'] });
      cerrar();
    } catch (e) {
      const errorApi =
        e instanceof ErrorApi
          ? e
          : new ErrorApi('ERROR_INTERNO', 'Algo salió mal. Probá de nuevo.');
      setError(errorApi);
      setErrorFecha(errorApi.details.find((d) => d.field === 'inscripcionCierraEn')?.message);
      if (errorApi.code === 'ESTADO_INVALIDO') {
        void cliente.invalidateQueries({ queryKey: ['torneo', torneo.id] });
      }
    } finally {
      setEnviando(false);
    }
  };

  return (
    <>
      <Boton disabled={deshabilitado} className="sm:px-6" onClick={() => setAbierto(true)}>
        {reabre ? 'Reabrir inscripción' : 'Abrir inscripción'}
      </Boton>
      <Dialogo
        abierto={abierto}
        titulo={reabre ? '¿Reabrir la inscripción?' : '¿Abrir la inscripción?'}
        textoConfirmar={reabre ? 'Reabrir inscripción' : 'Abrir inscripción'}
        variante={reabre ? 'peligro' : 'principal'}
        enviando={enviando}
        onConfirmar={() => void confirmar()}
        onCancelar={cerrar}
      >
        <AvisoError error={error} />
        <p>
          {reabre
            ? 'Al reabrirla se borra el fixture que ya hayas armado. El link público no cambia.'
            : 'Se crea el link público del torneo y las parejas ya pueden inscribirse.'}
        </p>
        {pideFecha && (
          <div className="mt-3">
            <Campo
              etiqueta="Nueva fecha de cierre de la inscripción"
              type="datetime-local"
              value={fecha}
              error={errorFecha}
              onChange={(e) => setFecha(e.target.value)}
            />
          </div>
        )}
      </Dialogo>
    </>
  );
}

/** RF-35: cancela el torneo tras confirmar. Nadie suma puntos. */
function CancelarTorneo({ torneo }: { torneo: Torneo }) {
  const cliente = useQueryClient();
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState<ErrorApi | null>(null);
  const [enviando, setEnviando] = useState(false);
  const cerrar = () => {
    setAbierto(false);
    setError(null);
  };
  const confirmar = async () => {
    setError(null);
    setEnviando(true);
    try {
      cliente.setQueryData(['torneo', torneo.id], await cancelarTorneo(torneo.id));
      await cliente.invalidateQueries({ queryKey: ['torneos'] });
      cerrar();
    } catch (e) {
      const errorApi =
        e instanceof ErrorApi
          ? e
          : new ErrorApi('ERROR_INTERNO', 'Algo salió mal. Probá de nuevo.');
      setError(errorApi);
      if (errorApi.code === 'ESTADO_INVALIDO') {
        void cliente.invalidateQueries({ queryKey: ['torneo', torneo.id] });
      }
    } finally {
      setEnviando(false);
    }
  };
  return (
    <>
      <Boton
        variante="peligro"
        className="min-h-10! w-auto! px-4 text-[0.9rem]"
        onClick={() => setAbierto(true)}
      >
        Cancelar torneo
      </Boton>
      <Dialogo
        abierto={abierto}
        titulo="¿Cancelar el torneo?"
        textoConfirmar="Cancelar torneo"
        enviando={enviando}
        onConfirmar={() => void confirmar()}
        onCancelar={cerrar}
      >
        <AvisoError error={error} />
        <p>El torneo queda cancelado y nadie suma puntos. Esto no se puede deshacer.</p>
      </Dialogo>
    </>
  );
}

function LinkPublico({ codigo }: { codigo: string }) {
  const [copiado, setCopiado] = useState<'si' | 'no' | null>(null);
  const link = linkPublico(codigo);
  const copiar = () =>
    navigator.clipboard.writeText(link).then(
      () => setCopiado('si'),
      () => setCopiado('no'),
    );
  return (
    <section aria-labelledby="titulo-link" className="rounded-lg border border-regla bg-hoja p-4">
      <h2 id="titulo-link" className="rotulo border-b-2 border-tinta pb-1.5">
        Link para compartir
      </h2>
      <p className="my-3 break-all rounded-md border border-dashed border-tinta-2 px-3 py-2 font-bold">
        {link}
      </p>
      <Boton variante="secundario" onClick={() => void copiar()}>
        Copiar link
      </Boton>
      <p role="status" className="mt-2 text-aclaracion">
        {copiado === 'si' && 'Link copiado.'}
        {copiado === 'no' && 'No pudimos copiarlo. Seleccionalo y copialo a mano.'}
      </p>
    </section>
  );
}

/** Fila de datos clave del encabezado: cifras grandes con su rótulo. */
function DatosClave({ torneo }: { torneo: Torneo }) {
  const datos: { rotulo: string; valor: string; chico?: string }[] = [
    {
      rotulo: 'Parejas confirmadas',
      valor: String(torneo.parejasConfirmadas),
      chico: `/${torneo.cupoParejas}`,
    },
    { rotulo: 'Canchas', valor: String(torneo.canchaIds.length) },
    { rotulo: 'Jornadas', valor: String(torneo.jornadas.length) },
  ];
  return (
    <dl className="mt-4 flex flex-wrap items-end gap-x-8 gap-y-3">
      {datos.map((d) => (
        <div key={d.rotulo}>
          <dt className="rotulo text-tinta-2">{d.rotulo}</dt>
          <dd className="cifra mt-1 text-[2rem] font-extrabold leading-none">
            {d.valor}
            {d.chico && (
              <span className="text-[1.25rem] font-semibold text-tinta-2">{d.chico}</span>
            )}
          </dd>
        </div>
      ))}
      <div>
        <dt className="rotulo text-tinta-2">Cierre de la inscripción</dt>
        <dd className="cifra mt-1 text-[1.35rem] font-bold leading-none">
          {mostrarFecha(torneo.inscripcionCierraEn)}
        </dd>
      </div>
    </dl>
  );
}

function Detalle({ torneo }: { torneo: Torneo }) {
  const [editando, setEditando] = useState(false);
  const puedeEditar = editable(torneo.estado);
  const puedeAbrir = torneo.estado === 'BORRADOR' || torneo.estado === 'INSCRIPCION_CERRADA';
  const puedeCancelar = puedeEditar || torneo.estado === 'EN_JUEGO';
  return (
    <>
      {torneo.avisos.map((a) => (
        <div
          key={a.codigo}
          role="alert"
          className="mb-5 rounded-lg border-2 border-tinta bg-pelota p-3 text-tinta"
        >
          <p className="font-bold">Atención</p>
          <p>{a.mensaje}</p>
          <p className="mt-1 text-aclaracion">El torneo se guardó igual: podés seguir.</p>
        </div>
      ))}

      <div className="grid gap-5 lg:grid-cols-[1fr_360px] lg:items-start">
        <div className="grid gap-5">
          {editando ? (
            <FormTorneoCargado
              torneo={torneo}
              alTerminar={() => setEditando(false)}
              alCancelar={() => setEditando(false)}
            />
          ) : (
            <>
              <section
                aria-label="Datos del torneo"
                className="rounded-lg border border-regla bg-hoja p-4"
              >
                <dl className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <dt className="rotulo border-b-2 border-tinta pb-1.5 text-tinta-2">Tipo</dt>
                    <dd className="mt-2 text-subtitulo">{nombreTipo[torneo.tipo]}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="rotulo border-b-2 border-tinta pb-1.5 text-tinta-2">Jornadas</dt>
                    <dd className="mt-1">
                      <ul>
                        {torneo.jornadas.map((j) => (
                          <li
                            key={j.inicio}
                            className="cifra border-t border-regla-2 py-2 text-[1.1rem] first:border-t-0"
                          >
                            {mostrarFecha(j.inicio)} a {mostrarFecha(j.fin).slice(-5)}
                          </li>
                        ))}
                      </ul>
                    </dd>
                  </div>
                </dl>
              </section>

              <div className="grid gap-2.5 sm:flex sm:flex-wrap sm:[&>button]:w-auto sm:[&>button]:px-6">
                {puedeAbrir && <AbrirInscripcion torneo={torneo} deshabilitado={false} />}
                {puedeEditar && (
                  <Boton variante="secundario" onClick={() => setEditando(true)}>
                    Editar torneo
                  </Boton>
                )}
              </div>
              {!puedeEditar && (
                <p>
                  Este torneo está {nombreEstado[torneo.estado].toLowerCase()} y ya no se puede
                  editar.
                </p>
              )}
              {puedeEditar && torneo.estado !== 'BORRADOR' && (
                <p className="-mt-3 text-aclaracion text-tinta-2">
                  Con el torneo fuera de borrador no se cambian el circuito ni el tipo.
                </p>
              )}

              {puedeCancelar && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-borde pt-4">
                  <p className="text-aclaracion text-tinta-2">
                    Cancelar el torneo no se puede deshacer.
                  </p>
                  <CancelarTorneo torneo={torneo} />
                </div>
              )}
            </>
          )}
        </div>

        <aside className="grid gap-5">
          {torneo.codigoPublico ? (
            <LinkPublico codigo={torneo.codigoPublico} />
          ) : (
            <p className="rounded-lg border border-dashed border-tinta-2 p-4 text-tinta-2">
              El link para compartir se crea al abrir la inscripción.
            </p>
          )}
          <Banner torneo={torneo} deshabilitado={editando} />
        </aside>
      </div>
    </>
  );
}

/** /torneos/:id: datos, estado, link para compartir, banner y edición. */
export function DetalleTorneo() {
  const { id = '' } = useParams();
  const consulta = useQuery({ queryKey: ['torneo', id], queryFn: () => verTorneo(id) });
  const noExiste = consulta.error instanceof ErrorApi && consulta.error.code === 'NO_ENCONTRADO';
  const torneo = consulta.data;
  return (
    <Pantalla
      titulo={torneo?.nombre ?? 'Torneo'}
      ancho="ancho"
      miga={
        <>
          <Miga to="/panel">Mis circuitos</Miga> /{' '}
          {torneo ? <Miga to={`/circuitos/${torneo.circuitoId}`}>Torneos</Miga> : 'Torneos'}
        </>
      }
      acciones={torneo && <Estado estado={torneo.estado} />}
      cabecera={
        !noExiste && (
          <>
            {torneo && <DatosClave torneo={torneo} />}
            <PestanasTorneo id={id} />
          </>
        )
      }
    >
      {noExiste ? (
        <>
          <p role="alert" className="mb-3 font-bold">
            No encontramos ese torneo.
          </p>
          <Enlace to="/panel">Volver a mis circuitos</Enlace>
        </>
      ) : (
        <Carga consulta={consulta} vacio="">
          {(t) => <Detalle torneo={t} />}
        </Carga>
      )}
    </Pantalla>
  );
}

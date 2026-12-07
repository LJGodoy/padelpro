import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { abrirInscripcionSchema } from '@padelpro/shared';
import type { Torneo } from '@padelpro/shared';
import { ErrorApi } from '../../api/cliente';
import { Boton } from '../../components/Boton';
import { Campo } from '../../components/Campo';
import { Carga } from '../../components/Carga';
import { Dialogo } from '../../components/Dialogo';
import { AvisoError, Enlace, Pantalla } from '../cuentas/formulario';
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
      <Boton disabled={deshabilitado} onClick={() => setAbierto(true)}>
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
      <Boton variante="peligro" onClick={() => setAbierto(true)}>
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
    <section aria-labelledby="titulo-link" className="mt-6 rounded-lg border border-linea p-4">
      <h2 id="titulo-link" className="text-subtitulo">
        Link para compartir
      </h2>
      <p className="my-2 break-all font-bold">{link}</p>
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

function Detalle({ torneo }: { torneo: Torneo }) {
  const [editando, setEditando] = useState(false);
  const puedeEditar = editable(torneo.estado);
  const puedeAbrir = torneo.estado === 'BORRADOR' || torneo.estado === 'INSCRIPCION_CERRADA';
  return (
    <>
      <nav className="mb-3 grid justify-items-start">
        <Enlace to={`/circuitos/${torneo.circuitoId}`}>Volver a los torneos del circuito</Enlace>
      </nav>
      <Estado estado={torneo.estado} />
      {torneo.avisos.map((a) => (
        <div
          key={a.codigo}
          role="alert"
          className="mt-4 rounded-lg border-2 border-negro bg-fluo p-3 text-negro"
        >
          <p className="font-bold">Atención</p>
          <p>{a.mensaje}</p>
          <p className="mt-1 text-aclaracion">El torneo se guardó igual: podés seguir.</p>
        </div>
      ))}

      {editando ? (
        <div className="mt-4">
          <FormTorneoCargado
            torneo={torneo}
            alTerminar={() => setEditando(false)}
            alCancelar={() => setEditando(false)}
          />
        </div>
      ) : (
        <dl className="mt-4 grid gap-2">
          <div>
            <dt className="text-aclaracion text-secundario">Tipo</dt>
            <dd>{nombreTipo[torneo.tipo]}</dd>
          </div>
          <div>
            <dt className="text-aclaracion text-secundario">Cupo</dt>
            <dd>
              {torneo.parejasConfirmadas} confirmadas de {torneo.cupoParejas} parejas
            </dd>
          </div>
          <div>
            <dt className="text-aclaracion text-secundario">Cierre de la inscripción</dt>
            <dd>{mostrarFecha(torneo.inscripcionCierraEn)}</dd>
          </div>
          <div>
            <dt className="text-aclaracion text-secundario">Canchas</dt>
            <dd>{torneo.canchaIds.length}</dd>
          </div>
          <div>
            <dt className="text-aclaracion text-secundario">Jornadas</dt>
            <dd>
              <ul>
                {torneo.jornadas.map((j) => (
                  <li key={j.inicio}>
                    {mostrarFecha(j.inicio)} a {mostrarFecha(j.fin).slice(-5)}
                  </li>
                ))}
              </ul>
            </dd>
          </div>
        </dl>
      )}

      {!editando && (
        <div className="mt-5 grid gap-2.5">
          {torneo.estado !== 'BORRADOR' && (
            <Link
              to={`/torneos/${torneo.id}/inscriptos`}
              className="flex min-h-[50px] w-full items-center justify-center rounded-lg border border-verde-oscuro bg-blanco px-4 text-boton text-verde-oscuro"
            >
              Ver inscriptos
            </Link>
          )}
          {torneo.estado !== 'BORRADOR' && (
            <Link
              to={`/torneos/${torneo.id}/fixture`}
              className="flex min-h-[50px] w-full items-center justify-center rounded-lg border border-verde-oscuro bg-blanco px-4 text-boton text-verde-oscuro"
            >
              Fixture
            </Link>
          )}
          {puedeAbrir && <AbrirInscripcion torneo={torneo} deshabilitado={false} />}
          {(puedeEditar || torneo.estado === 'EN_JUEGO') && <CancelarTorneo torneo={torneo} />}
          {puedeEditar ? (
            <Boton variante="secundario" onClick={() => setEditando(true)}>
              Editar torneo
            </Boton>
          ) : (
            <p>
              Este torneo está {nombreEstado[torneo.estado].toLowerCase()} y ya no se puede editar.
            </p>
          )}
        </div>
      )}
      {puedeEditar && !editando && torneo.estado !== 'BORRADOR' && (
        <p className="mt-2 text-aclaracion text-secundario">
          Con el torneo fuera de borrador no se cambian el circuito ni el tipo.
        </p>
      )}

      {torneo.codigoPublico ? (
        <LinkPublico codigo={torneo.codigoPublico} />
      ) : (
        <p className="mt-6 text-secundario">
          El link para compartir se crea al abrir la inscripción.
        </p>
      )}
      <Banner torneo={torneo} deshabilitado={editando} />
    </>
  );
}

/** /torneos/:id: datos, estado, link para compartir, banner y edición. */
export function DetalleTorneo() {
  const { id = '' } = useParams();
  const consulta = useQuery({ queryKey: ['torneo', id], queryFn: () => verTorneo(id) });
  const noExiste = consulta.error instanceof ErrorApi && consulta.error.code === 'NO_ENCONTRADO';
  return (
    <Pantalla titulo={consulta.data?.nombre ?? 'Torneo'}>
      {noExiste ? (
        <>
          <p role="alert" className="mb-3 font-bold">
            No encontramos ese torneo.
          </p>
          <Enlace to="/panel">Volver a mis circuitos</Enlace>
        </>
      ) : (
        <Carga consulta={consulta} vacio="">
          {(torneo) => <Detalle torneo={torneo} />}
        </Carga>
      )}
    </Pantalla>
  );
}

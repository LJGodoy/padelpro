import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { useParams } from 'react-router';
import { ErrorApi } from '../../api/cliente';
import { Boton } from '../../components/Boton';
import { Campo } from '../../components/Campo';
import { Carga } from '../../components/Carga';
import { Dialogo } from '../../components/Dialogo';
import { AvisoError, Enlace, Pantalla } from '../cuentas/formulario';
import { verTorneo } from '../torneos/api';
import { Estado } from '../torneos/Estado';
import { aCampoFecha, deCampoFecha, editable, mostrarFecha } from '../torneos/etiquetas';
import {
  armarFixture,
  finalizarTorneo,
  intercambiarParejas,
  iniciarTorneo,
  moverPartido,
  verFixture,
} from './api';
import { CargarResultado, comoTermino, nombrePareja } from './Resultado';
import type { Aviso, Fixture, ParejaPublica, Partido } from './api';

const aErrorApi = (e: unknown) =>
  e instanceof ErrorApi ? e : new ErrorApi('ERROR_INTERNO', 'Algo salió mal. Probá de nuevo.');

const nombreRonda = {
  DIECISEISAVOS: 'Dieciseisavos',
  OCTAVOS: 'Octavos',
  CUARTOS: 'Cuartos',
  SEMIFINAL: 'Semifinal',
  FINAL: 'Final',
};

/** Error del servidor, con el detalle (p. ej. qué torneos comparten canchas) si lo trae. */
function ErrorFixture({ error }: { error: unknown }) {
  if (!error) return null;
  const e = aErrorApi(error);
  return (
    <AvisoError error={e}>
      {e.details.length > 0 && (
        <ul className="mt-1 list-disc pl-5">
          {e.details.map((d, i) => (
            <li key={i}>{d.message}</li>
          ))}
        </ul>
      )}
    </AvisoError>
  );
}

function Avisos({ avisos }: { avisos: Aviso[] }) {
  return avisos.map((a, i) => (
    <div
      key={`${a.codigo}${i}`}
      role="alert"
      className="mt-3 rounded-lg border-2 border-negro bg-fluo p-3 text-negro"
    >
      <p className="font-bold">Atención</p>
      <p>{a.mensaje}</p>
      <p className="mt-1 text-aclaracion">Se guardó igual: podés seguir.</p>
    </div>
  ));
}

/** Pone el resultado de una mutación del fixture en la caché y vuelve a leer el torneo. */
function useGuardarFixture(torneoId: string) {
  const cliente = useQueryClient();
  return (fixture: Fixture) => {
    cliente.setQueryData(['fixture', torneoId], fixture);
    void cliente.invalidateQueries({ queryKey: ['torneo', torneoId] });
  };
}

/** Si el torneo ya cambió de estado, se vuelve a leer (ESTADO_INVALIDO). */
function useRelerSiCambio(torneoId: string) {
  const cliente = useQueryClient();
  return (e: unknown) => {
    if (aErrorApi(e).code === 'ESTADO_INVALIDO') {
      void cliente.invalidateQueries({ queryKey: ['torneo', torneoId] });
    }
  };
}

/** RF-23, RF-24, RF-32: arma o vuelve a armar, tras confirmar. */
function Armar({
  torneoId,
  hayFixture,
  afectados,
}: {
  torneoId: string;
  hayFixture: boolean;
  afectados: { id: string; nombre: string }[];
}) {
  const [abierto, setAbierto] = useState(false);
  const guardar = useGuardarFixture(torneoId);
  const relerSiCambio = useRelerSiCambio(torneoId);
  const armar = useMutation({
    mutationFn: () => armarFixture(torneoId),
    onSuccess: (f) => {
      guardar(f);
      setAbierto(false);
    },
    onError: relerSiCambio,
  });
  const cerrar = () => {
    setAbierto(false);
    armar.reset();
  };
  const texto = hayFixture ? 'Volver a armar' : 'Armar fixture';
  return (
    <>
      <Boton variante={hayFixture ? 'secundario' : 'principal'} onClick={() => setAbierto(true)}>
        {texto}
      </Boton>
      <Dialogo
        abierto={abierto}
        titulo={hayFixture ? '¿Volver a armar el fixture?' : '¿Armar el fixture?'}
        textoConfirmar={texto}
        variante={hayFixture ? 'peligro' : 'principal'}
        enviando={armar.isPending}
        onConfirmar={() => armar.mutate()}
        onCancelar={cerrar}
      >
        <ErrorFixture error={armar.error} />
        <p>
          {hayFixture
            ? 'Se sortea de nuevo y se reemplazan las zonas, la llave y los horarios que hay ahora. '
            : 'Se sortean las zonas y se programan los partidos. '}
          Si otros torneos usan las mismas canchas, se programan juntos.
        </p>
        {afectados.length > 0 && (
          <div className="mt-2">
            <p>Les cambian los horarios a:</p>
            <ul className="list-disc pl-5 font-bold">
              {afectados.map((a) => (
                <li key={a.id}>{a.nombre}</li>
              ))}
            </ul>
          </div>
        )}
      </Dialogo>
    </>
  );
}

/** RF-35: pasa el torneo a "en juego", tras confirmar. */
function Iniciar({ torneoId, deshabilitado }: { torneoId: string; deshabilitado: boolean }) {
  const cliente = useQueryClient();
  const [abierto, setAbierto] = useState(false);
  const relerSiCambio = useRelerSiCambio(torneoId);
  const iniciar = useMutation({
    mutationFn: () => iniciarTorneo(torneoId),
    onSuccess: (torneo) => {
      cliente.setQueryData(['torneo', torneoId], torneo);
      void cliente.invalidateQueries({ queryKey: ['torneos'] });
      setAbierto(false);
    },
    onError: relerSiCambio,
  });
  const cerrar = () => {
    setAbierto(false);
    iniciar.reset();
  };
  return (
    <>
      <Boton disabled={deshabilitado} onClick={() => setAbierto(true)}>
        Iniciar torneo
      </Boton>
      <Dialogo
        abierto={abierto}
        titulo="¿Iniciar el torneo?"
        textoConfirmar="Iniciar torneo"
        variante="principal"
        enviando={iniciar.isPending}
        onConfirmar={() => iniciar.mutate()}
        onCancelar={cerrar}
      >
        <ErrorFixture error={iniciar.error} />
        <p>
          El torneo pasa a "en juego". Después ya no se puede volver a armar el fixture ni
          intercambiar parejas.
        </p>
      </Dialogo>
    </>
  );
}

/** RF-26, RF-35: cierra el torneo y suma los puntos al ranking, tras confirmar. */
function Finalizar({ torneoId }: { torneoId: string }) {
  const cliente = useQueryClient();
  const [abierto, setAbierto] = useState(false);
  const relerSiCambio = useRelerSiCambio(torneoId);
  const finalizar = useMutation({
    mutationFn: () => finalizarTorneo(torneoId),
    onSuccess: (torneo) => {
      cliente.setQueryData(['torneo', torneoId], torneo);
      void cliente.invalidateQueries({ queryKey: ['torneos'] });
      setAbierto(false);
    },
    onError: relerSiCambio,
  });
  const cerrar = () => {
    setAbierto(false);
    finalizar.reset();
  };
  return (
    <>
      <Boton variante="secundario" onClick={() => setAbierto(true)}>
        Finalizar torneo
      </Boton>
      <Dialogo
        abierto={abierto}
        titulo="¿Finalizar el torneo?"
        textoConfirmar="Finalizar torneo"
        enviando={finalizar.isPending}
        onConfirmar={() => finalizar.mutate()}
        onCancelar={cerrar}
      >
        <ErrorFixture error={finalizar.error} />
        <p>
          Se suman los puntos al ranking. Después ya no se pueden cargar ni corregir resultados.
          Hacen falta todos los resultados.
        </p>
      </Dialogo>
    </>
  );
}

const claseSelect = 'min-h-[50px] w-full rounded-lg border border-borde bg-blanco px-3 text-comun';

/** RF-34: intercambia de zona dos parejas, solo antes de que empiece el torneo. */
function Intercambio({
  torneoId,
  fixture,
  habilitado,
}: {
  torneoId: string;
  fixture: Fixture;
  habilitado: boolean;
}) {
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [abierto, setAbierto] = useState(false);
  const guardar = useGuardarFixture(torneoId);
  const relerSiCambio = useRelerSiCambio(torneoId);
  const intercambio = useMutation({
    mutationFn: () => intercambiarParejas(torneoId, { pareja1Id: a, pareja2Id: b }),
    onSuccess: (f) => {
      guardar(f);
      setAbierto(false);
      setA('');
      setB('');
    },
    onError: relerSiCambio,
  });
  const cerrar = () => {
    setAbierto(false);
    intercambio.reset();
  };
  const opciones = fixture.zonas.flatMap((z) =>
    z.posiciones.map((p) => (
      <option key={p.pareja.id} value={p.pareja.id}>
        {nombrePareja(p.pareja)} (zona {z.letra})
      </option>
    )),
  );
  const selector = (etiqueta: string, valor: string, cambiar: (v: string) => void) => (
    <label className="block">
      <span className="mb-1.5 block">{etiqueta}</span>
      <select
        className={claseSelect}
        value={valor}
        disabled={!habilitado}
        onChange={(e) => cambiar(e.target.value)}
      >
        <option value="">Elegí una pareja</option>
        {opciones}
      </select>
    </label>
  );
  return (
    <section
      aria-labelledby="titulo-intercambio"
      className="mt-6 rounded-lg border border-linea p-4"
    >
      <h2 id="titulo-intercambio" className="text-subtitulo">
        Cambiar parejas de zona
      </h2>
      {!habilitado && (
        <p className="mt-1 text-secundario">
          Con el torneo en juego no se cambian parejas de zona.
        </p>
      )}
      <div className="mt-3 grid gap-3">
        {selector('Pareja A', a, setA)}
        {selector('Pareja B', b, setB)}
        <Boton
          variante="secundario"
          disabled={!habilitado || !a || !b || a === b}
          onClick={() => setAbierto(true)}
        >
          Intercambiar
        </Boton>
      </div>
      <Dialogo
        abierto={abierto}
        titulo="¿Intercambiar las parejas?"
        textoConfirmar="Intercambiar"
        variante="principal"
        enviando={intercambio.isPending}
        onConfirmar={() => intercambio.mutate()}
        onCancelar={cerrar}
      >
        <ErrorFixture error={intercambio.error} />
        <p>Cada pareja toma la zona, el orden y los partidos de la otra.</p>
      </Dialogo>
    </section>
  );
}

/** RF-34, RF-37: cambia cancha u horario; avisa si se superpone, también con otros torneos. */
function MoverPartido({
  partido,
  canchas,
  torneoId,
  alMover,
}: {
  partido: Partido;
  canchas: Fixture['canchas'];
  torneoId: string;
  alMover: (avisos: Aviso[]) => void;
}) {
  const cliente = useQueryClient();
  const relerSiCambio = useRelerSiCambio(torneoId);
  const [abierto, setAbierto] = useState(false);
  const [canchaId, setCanchaId] = useState(partido.canchaId ?? '');
  const [inicio, setInicio] = useState(partido.inicio ? aCampoFecha(partido.inicio) : '');
  const mover = useMutation({
    mutationFn: () =>
      moverPartido(partido.id, {
        ...(canchaId && canchaId !== partido.canchaId ? { canchaId } : {}),
        ...(inicio ? { inicio: deCampoFecha(inicio) } : {}),
      }),
    onSuccess: ({ avisos }) => {
      void cliente.invalidateQueries({ queryKey: ['fixture', torneoId] });
      alMover(avisos);
      setAbierto(false);
    },
    onError: relerSiCambio,
  });
  const cerrar = () => {
    setAbierto(false);
    mover.reset();
  };
  return (
    <>
      <button
        type="button"
        aria-label={`Mover el partido ${partido.numero}`}
        onClick={() => setAbierto(true)}
        className="min-h-11 text-verde-oscuro underline"
      >
        Mover
      </button>
      <Dialogo
        abierto={abierto}
        titulo={`Mover el partido ${partido.numero}`}
        textoConfirmar="Guardar"
        variante="principal"
        enviando={mover.isPending}
        onConfirmar={() => mover.mutate()}
        onCancelar={cerrar}
      >
        <ErrorFixture error={mover.error} />
        <div className="grid gap-3">
          <label className="block">
            <span className="mb-1.5 block">Cancha</span>
            <select
              className={claseSelect}
              value={canchaId}
              onChange={(e) => setCanchaId(e.target.value)}
            >
              {!partido.canchaId && <option value="">Sin cancha</option>}
              {canchas.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.complejo} · {c.nombre}
                </option>
              ))}
            </select>
          </label>
          <Campo
            etiqueta="Día y hora"
            type="datetime-local"
            value={inicio}
            onChange={(e) => setInicio(e.target.value)}
          />
        </div>
      </Dialogo>
    </>
  );
}

function Lugar({ pareja, origen }: { pareja: ParejaPublica | null; origen?: string | null }) {
  return pareja ? <>{nombrePareja(pareja)}</> : <i>{origen ?? 'Por definir'}</i>;
}

function FilaPartido({
  partido,
  canchas,
  torneoId,
  puedeMover,
  puedeCargar,
  alMover,
  alGuardar,
}: {
  partido: Partido;
  canchas: Fixture['canchas'];
  torneoId: string;
  puedeMover: boolean;
  puedeCargar: boolean;
  alMover: (avisos: Aviso[]) => void;
  alGuardar: (fixture: Fixture) => void;
}) {
  return (
    <li className="border-t border-linea py-3 first:border-t-0">
      <p className="text-aclaracion text-secundario">
        Partido {partido.numero}
        {partido.ronda && ` · ${nombreRonda[partido.ronda]}`}
      </p>
      <p className="break-words font-bold">
        <Lugar pareja={partido.pareja1} origen={partido.origen1} /> vs{' '}
        <Lugar pareja={partido.pareja2} origen={partido.origen2} />
      </p>
      {partido.sets.length > 0 && (
        <p>
          {partido.sets.map((s) => `${s.games1}-${s.games2}`).join(' ')}
          {comoTermino(partido.resultado)}
        </p>
      )}
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 break-words">
          {partido.inicio && partido.cancha
            ? `${mostrarFecha(partido.inicio)} · ${partido.cancha}${partido.complejo ? `, ${partido.complejo}` : ''}`
            : 'Sin horario'}
        </p>
        {puedeMover && (
          <MoverPartido partido={partido} canchas={canchas} torneoId={torneoId} alMover={alMover} />
        )}
      </div>
      {puedeCargar && partido.pareja1 && partido.pareja2 && (
        <CargarResultado partido={partido} alGuardar={alGuardar} />
      )}
    </li>
  );
}

function Tarjeta({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="mt-5 rounded-lg border border-linea p-4">
      <h2 className="text-subtitulo">{titulo}</h2>
      {children}
    </section>
  );
}

function Contenido({ torneoId }: { torneoId: string }) {
  const [avisosMovida, setAvisosMovida] = useState<Aviso[]>([]);
  const guardar = useGuardarFixture(torneoId);
  const torneo = useQuery({ queryKey: ['torneo', torneoId], queryFn: () => verTorneo(torneoId) });
  const consulta = useQuery({
    queryKey: ['fixture', torneoId],
    queryFn: () => verFixture(torneoId),
  });
  return (
    <Carga consulta={torneo} vacio="">
      {(t) => (
        <>
          <nav className="mb-3 grid justify-items-start">
            <Enlace to={`/torneos/${t.id}`}>Volver al torneo</Enlace>
          </nav>
          <Estado estado={t.estado} />
          <Carga consulta={consulta} vacio="">
            {(datos) => {
              // Sin fixture armado la API contesta zonas y partidos vacíos.
              const fixture = datos.zonas.length > 0 ? datos : null;
              const antes = editable(t.estado);
              const enJuego = t.estado === 'EN_JUEGO';
              return (
                <>
                  <div className="mt-4 grid gap-2.5">
                    {antes && (
                      <Armar
                        torneoId={t.id}
                        hayFixture={!!fixture}
                        afectados={datos.torneosAfectados}
                      />
                    )}
                    {t.estado === 'INSCRIPCION_CERRADA' && fixture && (
                      <Iniciar torneoId={t.id} deshabilitado={fixture.desactualizado} />
                    )}
                    {enJuego && fixture && <Finalizar torneoId={t.id} />}
                    {!antes && !enJuego && (
                      <p className="text-secundario">Este torneo ya no admite cambios.</p>
                    )}
                  </div>
                  {fixture?.desactualizado && antes && (
                    <p role="alert" className="mt-3 rounded-lg border-2 border-rojo p-3 text-rojo">
                      Cambiaron las parejas confirmadas. Volvé a armar el fixture antes de iniciar
                      el torneo.
                    </p>
                  )}
                  {fixture && t.estado !== 'FINALIZADO' && <Avisos avisos={fixture.avisos} />}
                  <Avisos avisos={avisosMovida} />
                  {!fixture ? (
                    <p className="mt-5 rounded-lg border border-linea p-4 text-center">
                      Todavía no hay fixture armado.
                    </p>
                  ) : (
                    <>
                      {fixture.zonas.map((z) => {
                        const partidos = fixture.partidos.filter((p) => p.zona === z.letra);
                        return (
                          <Tarjeta key={z.letra} titulo={`Zona ${z.letra}`}>
                            <table className="mt-2 w-full table-fixed text-aclaracion">
                              <thead>
                                <tr className="text-left text-secundario">
                                  <th className="w-7">#</th>
                                  <th>Pareja</th>
                                  <th className="w-10">Pts</th>
                                  <th className="w-10">DS</th>
                                  <th className="w-10">DG</th>
                                </tr>
                              </thead>
                              <tbody>
                                {z.posiciones.map((p) => (
                                  <tr key={p.pareja.id} className="border-t border-linea align-top">
                                    <td className="py-1">{p.puesto}</td>
                                    <td className="break-words py-1">{nombrePareja(p.pareja)}</td>
                                    <td className="py-1">{p.puntos}</td>
                                    <td className="py-1">{p.diferenciaSets}</td>
                                    <td className="py-1">{p.diferenciaGames}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                            <ul className="mt-2">
                              {partidos.map((p) => (
                                <FilaPartido
                                  key={p.id}
                                  partido={p}
                                  canchas={fixture.canchas}
                                  torneoId={t.id}
                                  puedeMover={antes || enJuego}
                                  puedeCargar={enJuego}
                                  alMover={setAvisosMovida}
                                  alGuardar={guardar}
                                />
                              ))}
                            </ul>
                          </Tarjeta>
                        );
                      })}
                      <Tarjeta titulo="Llave">
                        <ul>
                          {fixture.partidos
                            .filter((p) => p.zona === null)
                            .map((p) => (
                              <FilaPartido
                                key={p.id}
                                partido={p}
                                canchas={fixture.canchas}
                                torneoId={t.id}
                                puedeMover={antes || enJuego}
                                puedeCargar={enJuego}
                                alMover={setAvisosMovida}
                                alGuardar={guardar}
                              />
                            ))}
                        </ul>
                      </Tarjeta>
                      {(antes || enJuego) && (
                        <Intercambio torneoId={t.id} fixture={fixture} habilitado={antes} />
                      )}
                    </>
                  )}
                </>
              );
            }}
          </Carga>
        </>
      )}
    </Carga>
  );
}

/** /torneos/:id/fixture: zonas, llave y horarios; armar, ajustar e iniciar (P-10). */
export function Fixture() {
  const { id = '' } = useParams();
  return (
    <Pantalla titulo="Fixture">
      <Contenido torneoId={id} />
    </Pantalla>
  );
}

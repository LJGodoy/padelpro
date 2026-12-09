import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useParams } from 'react-router';
import { ErrorApi } from '../../api/cliente';
import { Boton } from '../../components/Boton';
import { Campo, claseCampo } from '../../components/Campo';
import { Carga } from '../../components/Carga';
import { Dialogo } from '../../components/Dialogo';
import { Marcador } from '../../components/Marcador';
import { listarCircuitos } from '../circuitos/api';
import { AvisoError, Miga, Pantalla } from '../cuentas/formulario';
import { PestanasTorneo } from '../torneos/Pestanas';
import { verTorneo } from '../torneos/api';
import { Estado } from '../torneos/Estado';
import { aCampoFecha, deCampoFecha, editable } from '../torneos/etiquetas';
import {
  armarFixture,
  finalizarTorneo,
  intercambiarParejas,
  iniciarTorneo,
  moverPartido,
  verFixture,
} from './api';
import { CargarResultado, nombrePareja } from './Resultado';
import {
  Avisos,
  diaCorto,
  horaCorta,
  nombreRonda,
  SetsPartido,
  TablaPosiciones,
  textoHorario,
} from './Vista';
import type { Aviso, Fixture, Partido } from './api';

const aErrorApi = (e: unknown) =>
  e instanceof ErrorApi ? e : new ErrorApi('ERROR_INTERNO', 'Algo salió mal. Probá de nuevo.');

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

const compacto = 'min-h-10 px-3.5 text-[0.9rem]';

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
      <Boton
        className={compacto}
        variante={hayFixture ? 'secundario' : 'principal'}
        onClick={() => setAbierto(true)}
      >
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
      <Boton className={compacto} disabled={deshabilitado} onClick={() => setAbierto(true)}>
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
      <Boton className={compacto} variante="secundario" onClick={() => setAbierto(true)}>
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
      <span className="mb-1.5 block text-aclaracion font-semibold">{etiqueta}</span>
      <select
        className={`${claseCampo()} disabled:bg-apagado disabled:text-tinta-2`}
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
      className="mt-8 rounded-lg border border-regla bg-hoja p-4"
    >
      <h2 id="titulo-intercambio" className="rotulo text-tinta-2">
        Cambiar parejas de zona
      </h2>
      {!habilitado && (
        <p className="mt-1 text-tinta-2">Con el torneo en juego no se cambian parejas de zona.</p>
      )}
      <div className="mt-3 grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
        {selector('Pareja A', a, setA)}
        {selector('Pareja B', b, setB)}
        <Boton
          variante="secundario"
          className="sm:px-6"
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
        className="min-h-11 flex-1 px-3 font-semibold text-tinta hover:bg-papel"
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
            <span className="mb-1.5 block text-aclaracion font-semibold">Cancha</span>
            <select
              className={claseCampo()}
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

const nombreLugar = (pareja: Partido['pareja1'], origen: string | null) =>
  pareja ? nombrePareja(pareja) : (origen ?? 'Por definir');

/** Un partido como marcador: sets o programa, y al pie la franja con Mover y Cargar resultado. */
function MarcadorPartido({
  partido,
  canchas,
  torneoId,
  variosComplejos,
  puedeMover,
  puedeCargar,
  alMover,
  alGuardar,
}: {
  partido: Partido;
  canchas: Fixture['canchas'];
  torneoId: string;
  variosComplejos: boolean;
  puedeMover: boolean;
  puedeCargar: boolean;
  alMover: (avisos: Aviso[]) => void;
  alGuardar: (fixture: Fixture) => void;
}) {
  const parejaA = nombreLugar(partido.pareja1, partido.origen1);
  const parejaB = nombreLugar(partido.pareja2, partido.origen2);
  const titulo = `Partido ${partido.numero}${partido.ronda ? ` · ${nombreRonda[partido.ronda]}` : ''}`;
  const jugado = partido.sets.length > 0 && partido.ganador !== null;
  const cargable = puedeCargar && partido.pareja1 && partido.pareja2;
  const franja = puedeMover || cargable;
  const comun = {
    parejaA,
    parejaB,
    titulo,
    children: franja ? (
      <>
        {puedeMover && (
          <MoverPartido partido={partido} canchas={canchas} torneoId={torneoId} alMover={alMover} />
        )}
        {cargable && <CargarResultado partido={partido} alGuardar={alGuardar} />}
      </>
    ) : undefined,
  };
  return (
    <>
      {jugado ? (
        <Marcador
          {...comun}
          detalle={textoHorario(partido)}
          resultado={{
            ganador: partido.ganador === 1 ? 'a' : 'b',
            puntosA: partido.sets.map((s) => s.games1),
            puntosB: partido.sets.map((s) => s.games2),
          }}
        />
      ) : (
        <Marcador
          {...comun}
          programa={{
            dia: partido.inicio ? diaCorto(partido.inicio) : 'Sin horario',
            hora: partido.inicio ? horaCorta(partido.inicio) : '--:--',
            cancha: partido.cancha ?? 'Sin cancha',
            ...(variosComplejos && partido.complejo ? { complejo: partido.complejo } : {}),
          }}
        />
      )}
      {/* Para lector de pantalla: el horario completo y los sets en texto, como en la lista. */}
      {!jugado && <p className="sr-only">{textoHorario(partido)}</p>}
      <div className="sr-only">
        <SetsPartido partido={partido} />
      </div>
    </>
  );
}

const claseSelector = (activo: boolean) =>
  `cifra inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-md border-[1.5px] border-tinta px-3 text-[1.25rem] font-extrabold ${activo ? 'bg-tinta text-blanco' : 'bg-hoja text-tinta hover:bg-blanco'}`;

/** Zonas y llave: una por vez, elegida con el selector de letras. */
function Planilla({
  fixture,
  torneoId,
  antes,
  enJuego,
  alMover,
  alGuardar,
}: {
  fixture: Fixture;
  torneoId: string;
  antes: boolean;
  enJuego: boolean;
  alMover: (avisos: Aviso[]) => void;
  alGuardar: (fixture: Fixture) => void;
}) {
  const llave = fixture.partidos.filter((p) => p.zona === null);
  const rondas = Object.keys(nombreRonda).filter((r) => llave.some((p) => p.ronda === r));
  const [elegida, setElegida] = useState('');
  const [rondaElegida, setRondaElegida] = useState('');
  const hayLlave = llave.length > 0;
  const actual =
    elegida === 'llave' && hayLlave
      ? 'llave'
      : fixture.zonas.some((z) => z.letra === elegida)
        ? elegida
        : (fixture.zonas[0]?.letra ?? 'llave');
  const ronda = rondas.includes(rondaElegida) ? rondaElegida : (rondas[0] ?? '');
  const variosComplejos = new Set(fixture.canchas.map((c) => c.complejo)).size > 1;
  const partido = (p: Partido) => (
    <li key={p.id}>
      <MarcadorPartido
        partido={p}
        canchas={fixture.canchas}
        torneoId={torneoId}
        variosComplejos={variosComplejos}
        puedeMover={antes || enJuego}
        puedeCargar={enJuego}
        alMover={alMover}
        alGuardar={alGuardar}
      />
    </li>
  );
  return (
    <>
      <div role="group" aria-label="Zona o llave" className="flex gap-2 overflow-x-auto py-1">
        {fixture.zonas.map((z) => (
          <button
            key={z.letra}
            type="button"
            aria-label={`Zona ${z.letra}`}
            aria-pressed={actual === z.letra}
            onClick={() => setElegida(z.letra)}
            className={claseSelector(actual === z.letra)}
          >
            {z.letra}
          </button>
        ))}
        {hayLlave && (
          <button
            type="button"
            aria-pressed={actual === 'llave'}
            onClick={() => setElegida('llave')}
            className={`${claseSelector(actual === 'llave')} rotulo`}
          >
            Llave
          </button>
        )}
      </div>

      {fixture.zonas.map((z) => (
        <section
          key={z.letra}
          aria-labelledby={`zona-${z.letra}`}
          hidden={actual !== z.letra}
          className="mt-4 lg:grid lg:grid-cols-[22.5rem_minmax(0,1fr)] lg:items-start lg:gap-6"
        >
          <div className="rounded-lg border border-regla bg-hoja p-4">
            <h2 id={`zona-${z.letra}`} className="titular text-[1.75rem]">
              Zona {z.letra}
            </h2>
            <TablaPosiciones posiciones={z.posiciones} />
          </div>
          <div className="mt-5 lg:mt-0">
            <h3 className="rotulo mb-2 text-tinta-2">Partidos de la zona</h3>
            <ul className="grid gap-3 xl:grid-cols-2">
              {fixture.partidos.filter((p) => p.zona === z.letra).map(partido)}
            </ul>
          </div>
        </section>
      ))}

      {hayLlave && (
        <section aria-labelledby="titulo-llave" hidden={actual !== 'llave'} className="mt-4">
          <h2 id="titulo-llave" className="titular text-[1.75rem]">
            Llave
          </h2>
          {/* En el celular, una ronda por vez; en la computadora se ven todas. */}
          <div
            role="group"
            aria-label="Ronda"
            className="mt-3 flex gap-2 overflow-x-auto py-1 lg:hidden"
          >
            {rondas.map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={ronda === r}
                onClick={() => setRondaElegida(r)}
                className={`${claseSelector(ronda === r)} rotulo`}
              >
                {nombreRonda[r as keyof typeof nombreRonda]}
              </button>
            ))}
          </div>
          <div className="mt-4 grid gap-6 lg:grid-cols-2">
            {rondas.map((r) => (
              <div key={r} className={ronda === r ? '' : 'hidden lg:block'}>
                <h3 className="rotulo mb-2 hidden text-tinta-2 lg:block">
                  {nombreRonda[r as keyof typeof nombreRonda]}
                </h3>
                <ul className="grid gap-3">{llave.filter((p) => p.ronda === r).map(partido)}</ul>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

/** /torneos/:id/fixture: zonas, llave y horarios; armar, ajustar e iniciar (P-10). */
export function Fixture() {
  const { id = '' } = useParams();
  const [avisosMovida, setAvisosMovida] = useState<Aviso[]>([]);
  const guardar = useGuardarFixture(id);
  const torneo = useQuery({ queryKey: ['torneo', id], queryFn: () => verTorneo(id) });
  const consulta = useQuery({ queryKey: ['fixture', id], queryFn: () => verFixture(id) });
  const circuitos = useQuery({ queryKey: ['circuitos'], queryFn: listarCircuitos });
  const t = torneo.data;
  const datos = consulta.data;
  // Sin fixture armado la API contesta zonas y partidos vacíos.
  const fixture = datos && datos.zonas.length > 0 ? datos : null;
  const antes = t ? editable(t.estado) : false;
  const enJuego = t?.estado === 'EN_JUEGO';
  const circuito = circuitos.data?.find((c) => c.id === t?.circuitoId);

  const acciones =
    t && datos ? (
      <>
        {antes && (
          <Armar torneoId={t.id} hayFixture={!!fixture} afectados={datos.torneosAfectados} />
        )}
        {t.estado === 'INSCRIPCION_CERRADA' && fixture && (
          <Iniciar torneoId={t.id} deshabilitado={fixture.desactualizado} />
        )}
        {enJuego && fixture && <Finalizar torneoId={t.id} />}
      </>
    ) : undefined;

  return (
    <Pantalla
      titulo={t?.nombre ?? 'Fixture'}
      ancho="ancho"
      miga={
        t ? (
          <Miga to={`/circuitos/${t.circuitoId}`}>
            {circuito ? `${circuito.nombre} / Torneos` : 'Torneos'}
          </Miga>
        ) : (
          <Miga to="/panel">Torneos</Miga>
        )
      }
      acciones={acciones}
      cabecera={
        <>
          {t && <Estado estado={t.estado} className="mt-3" />}
          <PestanasTorneo id={id} />
        </>
      }
    >
      <Carga consulta={torneo} vacio="">
        {(t) => (
          <Carga consulta={consulta} vacio="">
            {() => (
              <>
                {!antes && !enJuego && (
                  <p className="mb-4 text-tinta-2">Este torneo ya no admite cambios.</p>
                )}
                {fixture?.desactualizado && antes && (
                  <p role="alert" className="mb-4 rounded-md border-2 border-rojo p-3 text-rojo">
                    Cambiaron las parejas confirmadas. Volvé a armar el fixture antes de iniciar el
                    torneo.
                  </p>
                )}
                {fixture && t.estado !== 'FINALIZADO' && <Avisos avisos={fixture.avisos} />}
                <Avisos avisos={avisosMovida} />
                {!fixture ? (
                  <div className="rounded-lg border-[1.5px] border-dashed border-regla p-6 text-center">
                    <p>Todavía no hay fixture armado.</p>
                    {antes && (
                      <p className="mt-1 text-aclaracion text-tinta-2">
                        Con "Armar fixture" se sortean las zonas y se programan los partidos.
                      </p>
                    )}
                  </div>
                ) : (
                  <div className={fixture.avisos.length + avisosMovida.length > 0 ? 'mt-4' : ''}>
                    <Planilla
                      fixture={fixture}
                      torneoId={t.id}
                      antes={antes}
                      enJuego={enJuego}
                      alMover={setAvisosMovida}
                      alGuardar={guardar}
                    />
                    {(antes || enJuego) && (
                      <Intercambio torneoId={t.id} fixture={fixture} habilitado={antes} />
                    )}
                  </div>
                )}
              </>
            )}
          </Carga>
        )}
      </Carga>
    </Pantalla>
  );
}

import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorApi } from '../../api/cliente';
import { Dialogo } from '../../components/Dialogo';
import { AvisoError } from '../cuentas/formulario';
import { cargarResultado } from './api';
import type { Fixture, Partido, ParejaPublica, ResultadoEntrada } from './api';
import { armarResultado, hayTercerSet, inicialDe } from './validarResultado';
import type { SetTexto, Tipo } from './validarResultado';

const aErrorApi = (e: unknown) =>
  e instanceof ErrorApi ? e : new ErrorApi('ERROR_INTERNO', 'Algo salió mal. Probá de nuevo.');

export const nombrePareja = (p: ParejaPublica) => p.jugadores.map((j) => j.apellido).join(' y ');

// Cómo se muestra un resultado que no fue normal, al lado de los sets.
export const comoTermino = (r: Partido['resultado']) =>
  r === 'WO' ? ' (W.O.)' : r === 'ABANDONO' ? ' (abandono)' : '';

const tipos: { valor: Tipo; texto: string }[] = [
  { valor: 'NORMAL', texto: 'Normal' },
  { valor: 'WO', texto: 'W.O.' },
  { valor: 'ABANDONO', texto: 'Abandono' },
];

/** Opciones grandes de una sola elección (44 px de alto como mínimo). */
function Opciones<T extends string | number>({
  leyenda,
  name,
  valor,
  opciones,
  alElegir,
}: {
  leyenda: string;
  name: string;
  valor: T;
  opciones: { valor: T; texto: string }[];
  alElegir: (v: T) => void;
}) {
  return (
    <fieldset className="mt-3">
      <legend className="mb-1.5">{leyenda}</legend>
      <div className="grid gap-2">
        {opciones.map((o) => (
          <label
            key={o.valor}
            className={`flex min-h-12 items-center gap-3 rounded-lg border px-3 ${valor === o.valor ? 'border-2 border-verde-oscuro bg-desactivado font-bold' : 'border-borde'}`}
          >
            <input
              type="radio"
              name={name}
              checked={valor === o.valor}
              onChange={() => alElegir(o.valor)}
              className="size-5 accent-verde-oscuro"
            />
            {o.texto}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** RF-25, RF-26: carga o corrige el resultado de un partido. Pensado para el celular, al lado de la cancha. */
export function CargarResultado({
  partido,
  alGuardar,
}: {
  partido: Partido;
  alGuardar: (fixture: Fixture) => void;
}) {
  const { pareja1, pareja2 } = partido;
  const [abierto, setAbierto] = useState(false);
  const [tipo, setTipo] = useState<Tipo>('NORMAL');
  const [sets, setSets] = useState<SetTexto[]>([
    ['', ''],
    ['', ''],
    ['', ''],
  ]);
  const [quien, setQuien] = useState<0 | 1 | 2>(0);
  const [errorLocal, setErrorLocal] = useState<string>();
  // Lo que se borraría al corregir: se pide confirmación con la lista.
  const [afectados, setAfectados] = useState<string[] | null>(null);
  const [pendiente, setPendiente] = useState<ResultadoEntrada>();
  const guardar = useMutation({
    mutationFn: (entrada: ResultadoEntrada) => cargarResultado(partido.id, entrada),
    onSuccess: (fixture) => {
      cerrar();
      alGuardar(fixture);
    },
    onError: (e) => {
      const error = aErrorApi(e);
      if (error.code === 'RESULTADOS_AFECTADOS') setAfectados(error.details.map((d) => d.message));
    },
  });
  if (!pareja1 || !pareja2) return null;
  const nombres = [nombrePareja(pareja1), nombrePareja(pareja2)];
  const corrige = partido.resultado !== null;

  function cerrar() {
    setAbierto(false);
    setAfectados(null);
    setErrorLocal(undefined);
    guardar.reset();
  }
  // Con la lista de borrados a la vista, cancelar vuelve al formulario; si no, lo cierra.
  const atras = () => {
    if (!afectados) return cerrar();
    setAfectados(null);
    guardar.reset();
  };
  const abrir = () => {
    const inicial = inicialDe(partido);
    setTipo(inicial.tipo);
    setSets(inicial.sets);
    setQuien(inicial.quien);
    setAbierto(true);
  };
  const enviar = () => {
    const r = armarResultado(tipo, sets, quien);
    if ('error' in r) return setErrorLocal(r.error);
    setErrorLocal(undefined);
    setPendiente(r.entrada);
    guardar.mutate(r.entrada);
  };
  const cambiar =
    <T,>(poner: (v: T) => void) =>
    (v: T) => {
      setErrorLocal(undefined);
      guardar.reset();
      poner(v);
    };
  const ponerGames = (i: number, lado: 0 | 1, texto: string) =>
    cambiar(setSets)(
      sets.map((s, j) =>
        j === i ? (lado === 0 ? [texto, s[1]] : [s[0], texto]) : s,
      ) as SetTexto[],
    );
  const filas = tipo === 'NORMAL' ? (hayTercerSet(sets) ? 3 : 2) : 3;
  const error = guardar.error && !afectados ? aErrorApi(guardar.error) : null;

  return (
    <>
      <button
        type="button"
        aria-label={
          corrige
            ? `Corregir el partido ${partido.numero}`
            : `Cargar resultado del partido ${partido.numero}`
        }
        onClick={abrir}
        className="min-h-11 shrink-0 font-bold text-verde-oscuro underline"
      >
        {corrige ? 'Corregir' : 'Cargar resultado'}
      </button>
      <Dialogo
        abierto={abierto}
        titulo={afectados ? 'Se borran resultados' : `Resultado del partido ${partido.numero}`}
        textoConfirmar={afectados ? 'Borrar y guardar' : 'Guardar resultado'}
        variante={afectados ? 'peligro' : 'principal'}
        enviando={guardar.isPending}
        onConfirmar={() =>
          afectados && pendiente
            ? guardar.mutate({ ...pendiente, confirmarBorrado: true })
            : enviar()
        }
        onCancelar={atras}
      >
        {afectados ? (
          <>
            <p>Esta corrección cambia la llave. Se borran estos resultados:</p>
            <ul className="mt-2 list-disc pl-5 font-bold">
              {afectados.map((a, i) => (
                <li key={i}>{a}</li>
              ))}
            </ul>
            <p className="mt-2">¿Confirmás?</p>
          </>
        ) : (
          <>
            <AvisoError error={error} />
            {errorLocal && (
              <p
                role="alert"
                className="mb-3 rounded-lg border-2 border-rojo p-3 font-bold text-rojo"
              >
                {errorLocal}
              </p>
            )}
            <Opciones
              leyenda="Cómo terminó"
              name={`tipo-${partido.id}`}
              valor={tipo}
              opciones={tipos}
              alElegir={cambiar(setTipo)}
            />
            {tipo === 'NORMAL' || tipo === 'ABANDONO' ? (
              <div className="mt-3">
                {tipo === 'ABANDONO' && (
                  <p className="mb-2 text-aclaracion text-secundario">
                    Cargá los sets jugados. El último es el set que estaba en juego, con los games
                    que había.
                  </p>
                )}
                <div className="grid grid-cols-[3.5rem_1fr_1fr] items-end gap-2 text-aclaracion font-bold">
                  <span />
                  <span className="break-words">{nombres[0]}</span>
                  <span className="break-words">{nombres[1]}</span>
                  {sets.slice(0, filas).map((s, i) => (
                    <FilaSet
                      key={i}
                      numero={i + 1}
                      s={s}
                      nombres={nombres}
                      alCambiar={(l, t) => ponerGames(i, l, t)}
                    />
                  ))}
                </div>
              </div>
            ) : null}
            {tipo !== 'NORMAL' && (
              <Opciones
                leyenda={tipo === 'WO' ? 'Pareja que no se presentó' : 'Pareja que abandonó'}
                name={`quien-${partido.id}`}
                valor={quien}
                opciones={[
                  { valor: 1, texto: nombres[0]! },
                  { valor: 2, texto: nombres[1]! },
                ]}
                alElegir={cambiar(setQuien)}
              />
            )}
            {tipo === 'WO' && (
              <p className="mt-2 text-aclaracion text-secundario">
                Se guarda 6-0 y 6-0 para la otra pareja.
              </p>
            )}
          </>
        )}
      </Dialogo>
    </>
  );
}

function FilaSet({
  numero,
  s,
  nombres,
  alCambiar,
}: {
  numero: number;
  s: SetTexto;
  nombres: string[];
  alCambiar: (lado: 0 | 1, texto: string) => void;
}) {
  const campo = (lado: 0 | 1) => (
    <input
      type="text"
      inputMode="numeric"
      maxLength={2}
      autoComplete="off"
      aria-label={`Set ${numero}, games de ${nombres[lado]}`}
      value={s[lado]}
      onChange={(e) => alCambiar(lado, e.target.value)}
      className="min-h-12 w-full rounded-lg border border-borde bg-blanco text-center text-resultado font-bold"
    />
  );
  return (
    <>
      <span className="pb-3">Set {numero}</span>
      {campo(0)}
      {campo(1)}
    </>
  );
}

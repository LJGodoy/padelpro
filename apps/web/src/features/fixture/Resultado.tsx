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
  enColumnas = false,
}: {
  leyenda: string;
  name: string;
  valor: T;
  opciones: { valor: T; texto: string }[];
  alElegir: (v: T) => void;
  /** Una al lado de otra (para pocas opciones cortas). */
  enColumnas?: boolean;
}) {
  return (
    <fieldset className="mt-3">
      <legend className="rotulo mb-1.5 text-tinta-2">{leyenda}</legend>
      <div className={`grid gap-2 ${enColumnas ? 'grid-cols-3' : ''}`}>
        {opciones.map((o) => (
          <label
            key={o.valor}
            className={`flex min-h-12 items-center gap-2.5 rounded-md border px-3 ${enColumnas ? 'flex-col justify-center gap-1 px-1.5 py-1.5 text-center' : ''} ${valor === o.valor ? 'border-2 border-tinta bg-apagado font-bold' : 'border-borde bg-blanco'}`}
          >
            <input
              type="radio"
              name={name}
              checked={valor === o.valor}
              onChange={() => alElegir(o.valor)}
              className="size-5 shrink-0 accent-tinta"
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
  aspecto = 'franja',
}: {
  partido: Partido;
  alGuardar: (fixture: Fixture) => void;
  /** "franja": botón de la franja al pie de un marcador; "compacto": botón suelto en una fila. */
  aspecto?: 'franja' | 'compacto';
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
        className={
          aspecto === 'franja'
            ? `min-h-11 flex-1 px-3 font-bold text-tinta ${corrige ? 'hover:bg-papel' : 'bg-pelota hover:brightness-95'}`
            : `min-h-11 shrink-0 rounded-md border-[1.5px] border-tinta px-3 text-[0.9rem] font-bold text-tinta ${corrige ? '' : 'bg-pelota'}`
        }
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
                className="mb-3 rounded-md border-2 border-rojo p-3 font-bold text-rojo"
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
              enColumnas
            />
            {tipo === 'NORMAL' || tipo === 'ABANDONO' ? (
              <div className="mt-3">
                {tipo === 'ABANDONO' && (
                  <p className="mb-2 text-aclaracion text-tinta-2">
                    Cargá los sets jugados. El último es el set que estaba en juego, con los games
                    que había.
                  </p>
                )}
                {/* Tablero: una fila por pareja y una columna por set, como el marcador del partido. */}
                <div
                  className={`grid items-center overflow-hidden rounded-lg border border-regla bg-hoja ${filas === 3 ? 'grid-cols-[minmax(0,1fr)_3.5rem_3.5rem_3.5rem]' : 'grid-cols-[minmax(0,1fr)_3.5rem_3.5rem]'}`}
                >
                  <span className="rotulo px-3 py-1.5 text-tinta-2">Pareja</span>
                  {sets.slice(0, filas).map((_, i) => (
                    <span
                      key={i}
                      className="rotulo border-l border-regla-2 py-1.5 text-center text-tinta-2"
                    >
                      Set {i + 1}
                    </span>
                  ))}
                  {[0, 1].map((lado) => (
                    <FilaPareja
                      key={lado}
                      lado={lado as 0 | 1}
                      nombres={nombres}
                      sets={sets.slice(0, filas)}
                      alCambiar={ponerGames}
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
              <p className="mt-2 text-aclaracion text-tinta-2">
                Se guarda 6-0 y 6-0 para la otra pareja.
              </p>
            )}
          </>
        )}
      </Dialogo>
    </>
  );
}

/** La fila de una pareja en el tablero: su nombre y un casillero por set. */
function FilaPareja({
  lado,
  nombres,
  sets,
  alCambiar,
}: {
  lado: 0 | 1;
  nombres: string[];
  sets: SetTexto[];
  alCambiar: (set: number, lado: 0 | 1, texto: string) => void;
}) {
  return (
    <>
      <span className="min-h-14 border-t border-regla-2 px-3 py-2 font-bold break-words">
        {nombres[lado]}
      </span>
      {sets.map((s, i) => (
        <span
          key={i}
          className="grid h-full place-items-center border-t border-l border-regla-2 p-1"
        >
          <input
            type="text"
            inputMode="numeric"
            maxLength={2}
            autoComplete="off"
            aria-label={`Set ${i + 1}, games de ${nombres[lado]}`}
            value={s[lado]}
            onChange={(e) => alCambiar(i, lado, e.target.value)}
            className="cifra h-12 w-full rounded-md border border-borde bg-blanco text-center text-resultado-grande font-extrabold"
          />
        </span>
      ))}
    </>
  );
}

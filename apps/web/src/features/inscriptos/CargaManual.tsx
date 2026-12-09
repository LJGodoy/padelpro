import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { dniSchema, jugadorSoyNuevoSchema, sexos } from '@padelpro/shared';
import type { Jugador } from '@padelpro/shared';
import { ErrorApi } from '../../api/cliente';
import { Boton } from '../../components/Boton';
import { Campo } from '../../components/Campo';
import { AvisoError } from '../cuentas/formulario';
import { ORDINALES } from '../circuitos/Panel';
import { Seleccion } from '../torneos/FormTorneo';
import { buscarEnMisJugadores, cargarPareja, reemplazarPareja } from './api';
import type { JugadorManual, Pareja } from './api';

interface Datos {
  dni: string;
  /** undefined: sin buscar; null: no está en el listado, se carga como nuevo. */
  encontrado?: Jugador | null;
  nombre: string;
  apellido: string;
  sexo: string;
  categoria: string;
  telefono: string;
}
const vacio = (): Datos => ({
  dni: '',
  nombre: '',
  apellido: '',
  sexo: '',
  categoria: '',
  telefono: '',
});

const aErrorApi = (e: unknown) =>
  e instanceof ErrorApi ? e : new ErrorApi('ERROR_INTERNO', 'Algo salió mal. Probá de nuevo.');

/** Datos del formulario a lo que pide la API, o el mensaje de lo que falta. */
function aEntrada(d: Datos): { entrada: JugadorManual } | { error: string } {
  const dni = dniSchema.safeParse(d.dni);
  if (!dni.success) return { error: dni.error.issues[0]!.message };
  if (d.encontrado === undefined) return { error: 'Buscá el DNI para seguir.' };
  if (d.encontrado) return { entrada: { jugadorId: d.encontrado.id } };
  const nuevo = jugadorSoyNuevoSchema.omit({ tipo: true }).safeParse({ ...d, dni: dni.data });
  if (!nuevo.success) return { error: 'Completá todos los datos del jugador.' };
  return { entrada: nuevo.data };
}

function DatosJugador({
  titulo,
  datos,
  error,
  alCambiar,
}: {
  titulo: string;
  datos: Datos;
  error?: string;
  alCambiar: (d: Datos) => void;
}) {
  const [buscando, setBuscando] = useState(false);
  const [falla, setFalla] = useState<string>();
  const poner = (campo: keyof Datos, valor: string) => alCambiar({ ...datos, [campo]: valor });
  const buscar = async () => {
    const dni = dniSchema.safeParse(datos.dni);
    if (!dni.success) return setFalla(dni.error.issues[0]!.message);
    setFalla(undefined);
    setBuscando(true);
    try {
      alCambiar({ ...datos, dni: dni.data, encontrado: await buscarEnMisJugadores(dni.data) });
    } catch (e) {
      setFalla(aErrorApi(e).message);
    } finally {
      setBuscando(false);
    }
  };
  return (
    <fieldset className="grid content-start gap-3 rounded-md border border-regla bg-blanco p-3">
      <legend className="rotulo px-1">{titulo}</legend>
      <Campo
        etiqueta="DNI"
        inputMode="numeric"
        autoComplete="off"
        value={datos.dni}
        error={falla ?? error}
        onChange={(e) => alCambiar({ ...vacio(), dni: e.target.value })}
      />
      <Boton
        variante="secundario"
        className="min-h-11!"
        enviando={buscando}
        onClick={() => void buscar()}
      >
        Buscar DNI
      </Boton>
      {datos.encontrado && (
        <p role="status" className="font-bold">
          {datos.encontrado.nombre} {datos.encontrado.apellido},{' '}
          {ORDINALES[datos.encontrado.categoria]}
        </p>
      )}
      {datos.encontrado === null && (
        <>
          <p role="status">No está en tus jugadores. Cargá sus datos.</p>
          <Campo
            etiqueta="Nombre"
            value={datos.nombre}
            onChange={(e) => poner('nombre', e.target.value)}
          />
          <Campo
            etiqueta="Apellido"
            value={datos.apellido}
            onChange={(e) => poner('apellido', e.target.value)}
          />
          <Seleccion
            etiqueta="Sexo"
            name={`sexo-${titulo}`}
            value={datos.sexo}
            onChange={(e) => poner('sexo', e.target.value)}
          >
            <option value="">Elegí una opción</option>
            {sexos.map((s) => (
              <option key={s} value={s}>
                {s === 'FEMENINO' ? 'Femenino' : 'Masculino'}
              </option>
            ))}
          </Seleccion>
          <Seleccion
            etiqueta="Categoría"
            name={`categoria-${titulo}`}
            value={datos.categoria}
            onChange={(e) => poner('categoria', e.target.value)}
          >
            <option value="">Elegí una categoría</option>
            {ORDINALES.slice(1).map((o, i) => (
              <option key={o} value={i + 1}>
                {o}
              </option>
            ))}
          </Seleccion>
          <Campo
            etiqueta="Teléfono"
            type="tel"
            value={datos.telefono}
            onChange={(e) => poner('telefono', e.target.value)}
          />
        </>
      )}
    </fieldset>
  );
}

/**
 * CU-09 / RF-10, RF-15, RF-17: el dueño carga una pareja a mano. Con cupo queda confirmada; si no, anotada al final.
 * Con reemplazoDe (CU-10, RF-18) el formulario va abierto y la pareja nueva toma el lugar de esa.
 */
export function CargaManual({
  torneoId,
  reemplazoDe,
  alTerminar,
}: {
  torneoId: string;
  reemplazoDe?: string;
  alTerminar?: () => void;
}) {
  const cliente = useQueryClient();
  const idTitulo = useId();
  const [abierto, setAbierto] = useState(!!reemplazoDe);
  const [datos, setDatos] = useState<[Datos, Datos]>([vacio(), vacio()]);
  const [errores, setErrores] = useState<(string | undefined)[]>([]);
  const [resultado, setResultado] = useState<Pareja>();
  const carga = useMutation({
    mutationFn: (jugadores: JugadorManual[]) =>
      reemplazoDe ? reemplazarPareja(reemplazoDe, jugadores) : cargarPareja(torneoId, jugadores),
    onSuccess: (pareja) => {
      setResultado(pareja);
      setAbierto(false);
      alTerminar?.();
      setDatos([vacio(), vacio()]);
      void cliente.invalidateQueries({ queryKey: ['parejas', torneoId] });
      void cliente.invalidateQueries({ queryKey: ['torneo', torneoId] });
    },
    onError: (e) => {
      if (aErrorApi(e).code === 'ESTADO_INVALIDO') {
        void cliente.invalidateQueries({ queryKey: ['torneo', torneoId] });
      }
    },
  });
  const enviar = () => {
    const filas = datos.map(aEntrada);
    const dnis = datos.map((d) => d.dni);
    const mensajes = filas.map((f, i) =>
      'error' in f
        ? f.error
        : i === 1 && dnis[0] === dnis[1]
          ? 'Los dos jugadores no pueden tener el mismo DNI.'
          : undefined,
    );
    setErrores(mensajes);
    if (mensajes.some(Boolean)) return;
    setResultado(undefined);
    carga.mutate(filas.map((f) => ('entrada' in f ? f.entrada : null)!));
  };
  const error = carga.error && aErrorApi(carga.error);
  // La API señala el jugador con details.field "jugadores.0..." o "jugadores.1...".
  const deJugador = (i: number) =>
    error?.details.find((d) => d.field.startsWith(`jugadores.${i}`))?.message;
  const ponerDatos = (i: 0 | 1) => (d: Datos) => {
    carga.reset();
    setErrores([]);
    setDatos((prev) => (i === 0 ? [d, prev[1]] : [prev[0], d]));
  };
  return (
    <section
      aria-labelledby={idTitulo}
      className={
        reemplazoDe
          ? 'border-t border-regla-2 p-4'
          : 'mt-6 rounded-lg border border-regla bg-hoja p-4 lg:p-6'
      }
    >
      <h2 id={idTitulo} className="rotulo border-b-2 border-tinta pb-1.5">
        {reemplazoDe ? 'Reemplazar la pareja' : 'Cargar una pareja'}
      </h2>
      {resultado && (
        <p role="status" className="mt-3 rounded-md border-2 border-tinta bg-blanco p-3 font-bold">
          {resultado.estado === 'CONFIRMADA'
            ? 'Pareja cargada y confirmada.'
            : 'No hay cupo: la pareja quedó anotada al final de la lista.'}
        </p>
      )}
      {abierto ? (
        <form
          noValidate
          className="mt-4"
          onSubmit={(e) => {
            e.preventDefault();
            enviar();
          }}
        >
          <div className={`grid gap-4 ${reemplazoDe ? '' : 'lg:grid-cols-2'}`}>
            <DatosJugador
              titulo="Jugador 1"
              datos={datos[0]}
              error={errores[0] ?? deJugador(0)}
              alCambiar={ponerDatos(0)}
            />
            <DatosJugador
              titulo="Jugador 2"
              datos={datos[1]}
              error={errores[1] ?? deJugador(1)}
              alCambiar={ponerDatos(1)}
            />
          </div>
          <div className="mt-4 grid gap-2.5">
            <AvisoError error={error || null} />
            <Boton type="submit" enviando={carga.isPending}>
              {reemplazoDe ? 'Reemplazar pareja' : 'Cargar pareja'}
            </Boton>
            <Boton
              variante="secundario"
              disabled={carga.isPending}
              onClick={() => {
                setAbierto(false);
                carga.reset();
                alTerminar?.();
              }}
            >
              Cancelar
            </Boton>
          </div>
        </form>
      ) : (
        <Boton
          variante="secundario"
          className="mt-3 sm:w-auto! sm:px-6"
          onClick={() => {
            setResultado(undefined);
            setAbierto(true);
          }}
        >
          Cargar pareja
        </Boton>
      )}
    </section>
  );
}

import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useForm } from 'react-hook-form';
import { dniSchema, jugadorSoyNuevoSchema, sexos } from '@padelpro/shared';
import type { JugadorEncontrado, JugadorInscripcion, z } from '@padelpro/shared';
import { Boton } from '../../components/Boton';
import { Campo } from '../../components/Campo';
import { ORDINALES } from '../circuitos/Panel';
import { Seleccion } from '../torneos/FormTorneo';
import { aErrorApi, buscarJugador } from './api';

export interface JugadorListo {
  datos: JugadorInscripcion;
  /** Cómo se muestra al confirmarlo: "Martín R." o "Ana Pérez". */
  etiqueta: string;
}
export interface Problema {
  codigo: string;
  mensaje: string;
}

type Modo = JugadorInscripcion['tipo'];

const esquemaNuevo = jugadorSoyNuevoSchema.omit({ tipo: true });
const nombreSexo = { FEMENINO: 'Femenino', MASCULINO: 'Masculino' } as const;

const alternar = (activo: boolean) =>
  `flex min-h-[50px] w-full items-center justify-center rounded-md border-[1.5px] border-tinta px-4 text-boton ${activo ? 'bg-tinta text-blanco' : 'bg-blanco text-tinta'}`;

/** RF-12: DNI, buscar, y confirmar que el nombre que aparece es el propio. */
function YaJugue({
  codigo,
  dni,
  alCambiarDni,
  alListo,
  alNuevo,
}: {
  codigo: string;
  dni: string;
  alCambiarDni: (dni: string) => void;
  alListo: (jugador: JugadorListo) => void;
  alNuevo: () => void;
}) {
  const [error, setError] = useState<string>();
  const [noEsta, setNoEsta] = useState(false);
  const [encontrado, setEncontrado] = useState<JugadorEncontrado | null>(null);
  const [buscando, setBuscando] = useState(false);

  const buscar = async (e: FormEvent) => {
    e.preventDefault();
    const valido = dniSchema.safeParse(dni);
    if (!valido.success) {
      setError(valido.error.issues[0]?.message);
      return;
    }
    setBuscando(true);
    try {
      setEncontrado(await buscarJugador(codigo, valido.data));
    } catch (e) {
      const falla = aErrorApi(e);
      // 404 con details: el DNI no está. Sin details sería un torneo que no existe.
      if (falla.code === 'NO_ENCONTRADO' && falla.details.some((d) => d.field === 'dni')) {
        setNoEsta(true);
      } else {
        setError(falla.message);
      }
    } finally {
      setBuscando(false);
    }
  };

  return (
    <div className="mt-4">
      <form onSubmit={(e) => void buscar(e)} noValidate className="grid gap-3">
        <Campo
          etiqueta="DNI"
          inputMode="numeric"
          autoComplete="off"
          value={dni}
          error={error}
          onChange={(e) => {
            alCambiarDni(e.target.value);
            setError(undefined);
            setNoEsta(false);
            setEncontrado(null);
          }}
        />
        <Boton type="submit" variante="secundario" enviando={buscando}>
          Buscar
        </Boton>
      </form>
      {noEsta && (
        <div role="alert" className="mt-3 rounded-md border-2 border-rojo bg-blanco p-3">
          <p className="font-bold text-rojo">No encontramos ese DNI en el listado.</p>
          <p className="mb-3">
            Si es la primera vez que jugás con este organizador, cargá tus datos.
          </p>
          <Boton variante="secundario" onClick={alNuevo}>
            Cargar mis datos como nuevo/a
          </Boton>
        </div>
      )}
      {encontrado && (
        <div role="status" className="mt-3 rounded-md border-[1.5px] border-tinta bg-blanco p-3">
          <p className="mb-3">
            ¿Sos <b>{`${encontrado.nombre} ${encontrado.inicialApellido}.`}</b>?
          </p>
          <div className="grid gap-2.5">
            <Boton
              variante="secundario"
              onClick={() =>
                alListo({
                  datos: { tipo: 'YA_JUGUE', dni: dni.trim() },
                  etiqueta: `${encontrado.nombre} ${encontrado.inicialApellido}.`,
                })
              }
            >
              Sí, soy yo
            </Boton>
            <Boton
              variante="secundario"
              onClick={() => {
                alCambiarDni('');
                setEncontrado(null);
              }}
            >
              No, cambiar el DNI
            </Boton>
          </div>
        </div>
      )}
    </div>
  );
}

type EntradaNuevo = z.input<typeof esquemaNuevo>;
type Borrador = Partial<EntradaNuevo>;

/** Campos que la API puede señalar en un jugador nuevo, en el orden del formulario. */
export const CAMPOS_NUEVO = ['nombre', 'apellido', 'dni', 'sexo', 'categoria', 'telefono'] as const;
export type CampoNuevo = (typeof CAMPOS_NUEVO)[number];
/** Mensajes de la API por campo, para mostrarlos en el formulario del jugador nuevo. */
export type ErroresCampo = Partial<Record<CampoNuevo, string>>;

/** RF-13: los seis campos, todos obligatorios. Lo escrito se guarda en el borrador del jugador. */
function SoyNuevo({
  dniInicial,
  borrador,
  erroresApi,
  alBorrador,
  alListo,
}: {
  dniInicial: string;
  borrador?: Borrador;
  erroresApi?: ErroresCampo;
  alBorrador: (valores: Borrador) => void;
  alListo: (jugador: JugadorListo) => void;
}) {
  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors },
  } = useForm<EntradaNuevo, unknown, z.output<typeof esquemaNuevo>>({
    resolver: zodResolver(esquemaNuevo),
    defaultValues: { ...borrador, dni: borrador?.dni || dniInicial },
  });
  // Cada cambio va al borrador, así el formulario puede volver a abrirse con todo lo escrito.
  useEffect(() => {
    const suscripcion = watch((valores) => alBorrador(valores as Borrador));
    return () => suscripcion.unsubscribe();
  }, [watch, alBorrador]);
  // Lo que la API rechazó se marca en su campo y el foco va al primero.
  useEffect(() => {
    if (!erroresApi) return;
    let primero = true;
    for (const campo of CAMPOS_NUEVO) {
      const message = erroresApi[campo];
      if (!message) continue;
      setError(campo, { type: 'server', message }, { shouldFocus: primero });
      primero = false;
    }
  }, [erroresApi, setError]);
  const enviar = handleSubmit((d) =>
    alListo({ datos: { tipo: 'SOY_NUEVO', ...d }, etiqueta: `${d.nombre} ${d.apellido}` }),
  );
  return (
    <form onSubmit={(e) => void enviar(e)} noValidate className="mt-4 grid gap-4">
      <Campo
        etiqueta="Nombre"
        autoComplete="off"
        error={errors.nombre?.message}
        {...register('nombre')}
      />
      <Campo
        etiqueta="Apellido"
        autoComplete="off"
        error={errors.apellido?.message}
        {...register('apellido')}
      />
      <Campo
        etiqueta="DNI"
        inputMode="numeric"
        autoComplete="off"
        error={errors.dni?.message}
        {...register('dni')}
      />
      <Seleccion etiqueta="Sexo" error={errors.sexo?.message} {...register('sexo')}>
        <option value="">Elegí una opción</option>
        {sexos.map((s) => (
          <option key={s} value={s}>
            {nombreSexo[s]}
          </option>
        ))}
      </Seleccion>
      <Seleccion etiqueta="Categoría" error={errors.categoria?.message} {...register('categoria')}>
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
        autoComplete="off"
        error={errors.telefono?.message}
        {...register('telefono')}
      />
      <Boton type="submit" variante="secundario">
        Guardar mis datos
      </Boton>
    </form>
  );
}

/** Un jugador de la pareja (RF-11): cada uno elige "Ya jugué" o "Soy nuevo/a" por su cuenta. */
export function Jugador({
  n,
  codigo,
  listo,
  problema,
  erroresApi,
  alListo,
  alCambiar,
}: {
  n: 1 | 2;
  codigo: string;
  listo: JugadorListo | null;
  problema?: Problema;
  /** Campos del jugador nuevo que la API rechazó: reabren el formulario con esos mensajes. */
  erroresApi?: ErroresCampo;
  alListo: (jugador: JugadorListo) => void;
  alCambiar: () => void;
}) {
  const [modo, setModo] = useState<Modo>('YA_JUGUE');
  const [dni, setDni] = useState('');
  const [borrador, setBorrador] = useState<Borrador>();
  const [erroresVistos, setErroresVistos] = useState(erroresApi);
  const titulo = `Jugador ${n}`;

  // Llegan errores de campo nuevos: se vuelve al formulario de jugador nuevo.
  if (erroresApi !== erroresVistos) {
    setErroresVistos(erroresApi);
    if (erroresApi) setModo('SOY_NUEVO');
  }

  const seguirConYaJugue = (dniGuardado: string) => {
    setDni(dniGuardado);
    setModo('YA_JUGUE');
    alCambiar();
  };

  return (
    <section
      aria-labelledby={`jugador-${n}`}
      className="rounded-lg border border-regla bg-hoja p-4"
    >
      <h2 id={`jugador-${n}`} className="titular text-[1.6rem]">
        {titulo}
      </h2>
      {listo ? (
        <div className="mt-2 flex items-center justify-between gap-3">
          <span className="text-resultado font-bold">{listo.etiqueta}</span>
          <Boton variante="secundario" className="w-auto! shrink-0" onClick={alCambiar}>
            Cambiar<span className="sr-only"> el {titulo.toLowerCase()}</span>
          </Boton>
        </div>
      ) : (
        <>
          <div
            role="group"
            aria-label={`Cómo se identifica el ${titulo.toLowerCase()}`}
            className="mt-2.5 grid grid-cols-2 gap-2"
          >
            <button
              type="button"
              aria-pressed={modo === 'YA_JUGUE'}
              className={alternar(modo === 'YA_JUGUE')}
              onClick={() => setModo('YA_JUGUE')}
            >
              Ya jugué
            </button>
            <button
              type="button"
              aria-pressed={modo === 'SOY_NUEVO'}
              className={alternar(modo === 'SOY_NUEVO')}
              onClick={() => setModo('SOY_NUEVO')}
            >
              Soy nuevo/a
            </button>
          </div>
          {modo === 'YA_JUGUE' ? (
            <YaJugue
              codigo={codigo}
              dni={dni}
              alCambiarDni={setDni}
              alListo={alListo}
              alNuevo={() => setModo('SOY_NUEVO')}
            />
          ) : (
            <>
              {erroresApi && (
                <p className="mt-4 rounded-md border-2 border-rojo bg-blanco p-3 font-bold text-rojo">
                  No pudimos guardar la inscripción: revisá los datos marcados en rojo.
                </p>
              )}
              <SoyNuevo
                dniInicial={dni}
                borrador={borrador}
                erroresApi={erroresApi}
                alBorrador={setBorrador}
                alListo={alListo}
              />
            </>
          )}
        </>
      )}
      {problema && (
        <div role="alert" className="mt-3 rounded-md border-2 border-rojo bg-blanco p-3">
          <p className="font-bold text-rojo">{problema.mensaje}</p>
          {problema.codigo === 'DNI_EN_LISTADO' && listo && (
            <Boton
              variante="secundario"
              className="mt-3"
              onClick={() => seguirConYaJugue(listo.datos.dni)}
            >
              Seguir con Ya jugué
            </Boton>
          )}
        </div>
      )}
    </section>
  );
}

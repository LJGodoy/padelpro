import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { ReactNode, SelectHTMLAttributes } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { tiposTorneo, torneoEntradaSchema, z } from '@padelpro/shared';
import type { Circuito, Complejo, Torneo, TipoTorneo, TorneoEntrada } from '@padelpro/shared';
import { Boton } from '../../components/Boton';
import { Campo, claseCampo } from '../../components/Campo';
import { Carga } from '../../components/Carga';
import { listarCircuitos, listarComplejos } from '../circuitos/api';
import { AvisoError, Enlace, errorDeEnvio } from '../cuentas/formulario';
import { crearTorneo, editarTorneo } from './api';
import {
  aCampoFecha,
  cierreEditable,
  deCampoFecha,
  nombreEstado,
  nombreTipo,
  tipoYCircuitoEditables,
} from './etiquetas';

type Valores = {
  circuitoId: string;
  complejoId: string;
  nombre: string;
  tipo: TipoTorneo | '';
  cupoParejas: string;
  inscripcionCierraEn: string;
  canchaIds: string[];
  jornadas: { inicio: string; fin: string }[];
};

const CAMPOS = [
  'circuitoId',
  'complejoId',
  'nombre',
  'tipo',
  'cupoParejas',
  'inscripcionCierraEn',
  'canchaIds',
  'jornadas',
] as const;

interface SeleccionProps extends SelectHTMLAttributes<HTMLSelectElement> {
  etiqueta: string;
  error?: string;
  ayuda?: string;
}

export function Seleccion({ etiqueta, error, ayuda, id, children, ...resto }: SeleccionProps) {
  const idCampo = id ?? `sel-${resto.name}`;
  return (
    <div>
      <label htmlFor={idCampo} className="mb-1.5 block text-aclaracion font-semibold">
        {etiqueta}
      </label>
      <select
        id={idCampo}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${idCampo}-error` : undefined}
        className={`${claseCampo(Boolean(error))} disabled:bg-apagado disabled:text-tinta-2`}
        {...resto}
      >
        {children}
      </select>
      {ayuda && <p className="mt-1.5 text-aclaracion text-tinta-2">{ayuda}</p>}
      {error && (
        <p
          id={`${idCampo}-error`}
          role="alert"
          className="mt-1.5 text-aclaracion font-bold text-rojo"
        >
          {error}
        </p>
      )}
    </div>
  );
}

/** Sección de la planilla: rótulo con línea de tinta y sus campos debajo. */
const Seccion = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <section className="grid gap-4">
    <h2 className="rotulo border-b-2 border-tinta pb-1.5">{titulo}</h2>
    {children}
  </section>
);

const Ayuda = ({ children }: { children: string }) => (
  <p className="-mt-2.5 text-aclaracion text-tinta-2">{children}</p>
);

interface Props {
  circuitos: Circuito[];
  complejos: Complejo[];
  /** Con torneo se edita; sin torneo se crea. */
  torneo?: Torneo;
  circuitoInicial?: string;
  alTerminar: (torneo: Torneo) => void;
  alCancelar: () => void;
}

export function FormTorneo({
  circuitos,
  complejos,
  torneo,
  circuitoInicial,
  alTerminar,
  alCancelar,
}: Props) {
  const cliente = useQueryClient();
  const [error, setErrorApi] = useState<ErrorApiEstado>(null);
  const estado = torneo?.estado ?? 'BORRADOR';
  const sedeUnica = complejos.length === 1 ? complejos[0] : undefined;

  // Lo que el estado no deja cambiar se manda como está: así se envía el formulario entero (PATCH acepta repetidos).
  const fijos = torneo
    ? {
        ...(!tipoYCircuitoEditables(estado) && {
          circuitoId: torneo.circuitoId,
          tipo: torneo.tipo,
        }),
        ...(!cierreEditable(estado) && { inscripcionCierraEn: torneo.inscripcionCierraEn }),
      }
    : {};
  const esquema = z.preprocess((bruto) => {
    const v = bruto as Valores;
    return {
      circuitoId: v.circuitoId || undefined,
      complejoId: v.complejoId || undefined,
      nombre: v.nombre,
      tipo: v.tipo || undefined,
      cupoParejas: v.cupoParejas,
      inscripcionCierraEn: deCampoFecha(v.inscripcionCierraEn),
      jornadas: v.jornadas.map((j) => ({
        inicio: deCampoFecha(j.inicio),
        fin: deCampoFecha(j.fin),
      })),
      canchaIds: v.canchaIds,
      ...fijos,
    };
  }, torneoEntradaSchema) as unknown as z.ZodType<TorneoEntrada, z.ZodTypeDef, Valores>;

  const form = useForm<Valores, unknown, TorneoEntrada>({
    resolver: zodResolver(esquema),
    defaultValues: torneo
      ? {
          circuitoId: torneo.circuitoId,
          complejoId: torneo.complejoId,
          nombre: torneo.nombre,
          tipo: torneo.tipo,
          cupoParejas: String(torneo.cupoParejas),
          inscripcionCierraEn: aCampoFecha(torneo.inscripcionCierraEn),
          canchaIds: torneo.canchaIds,
          jornadas: torneo.jornadas.map((j) => ({
            inicio: aCampoFecha(j.inicio),
            fin: aCampoFecha(j.fin),
          })),
        }
      : {
          circuitoId: circuitoInicial ?? (circuitos.length === 1 ? circuitos[0]!.id : ''),
          complejoId: sedeUnica?.id ?? '',
          nombre: '',
          tipo: '',
          cupoParejas: '',
          inscripcionCierraEn: '',
          // RF-07: con la sede elegida, todas sus canchas arrancan marcadas.
          canchaIds: sedeUnica?.canchas.map((c) => c.id) ?? [],
          jornadas: [{ inicio: '', fin: '' }],
        },
  });
  const { register, formState, watch, setValue } = form;
  const { errors } = formState;
  const jornadas = useFieldArray({ control: form.control, name: 'jornadas' });
  const canchaIds = watch('canchaIds');
  const complejoId = watch('complejoId');

  const bloqueaTipoCircuito = !tipoYCircuitoEditables(estado);
  const bloqueaCierre = !cierreEditable(estado);
  const motivoCircuitoTipo = `No se cambia con el torneo en estado "${nombreEstado[estado]}": solo en borrador.`;

  const cambiarSede = (nueva: string) => {
    const deSede = (id: string) =>
      complejos.find((c) => c.id === id)?.canchas.map((c) => c.id) ?? [];
    const anteriores = deSede(complejoId);
    setValue(
      'canchaIds',
      [...new Set([...canchaIds.filter((c) => !anteriores.includes(c)), ...deSede(nueva)])],
      { shouldValidate: formState.isSubmitted },
    );
  };
  const marcar = (id: string, marcada: boolean) =>
    setValue('canchaIds', marcada ? [...canchaIds, id] : canchaIds.filter((c) => c !== id), {
      shouldValidate: formState.isSubmitted,
    });

  const enviar = form.handleSubmit(async (datos) => {
    setErrorApi(null);
    try {
      const guardado = torneo ? await editarTorneo(torneo.id, datos) : await crearTorneo(datos);
      cliente.setQueryData(['torneo', guardado.id], guardado);
      await cliente.invalidateQueries({ queryKey: ['torneos'] });
      alTerminar(guardado);
    } catch (e) {
      const errorApi = errorDeEnvio(e, form.setError, CAMPOS);
      setErrorApi(errorApi);
      // Si el estado cambió por otro lado, se refresca para que los campos bloqueados queden al día.
      if (torneo && errorApi.code === 'ESTADO_INVALIDO') {
        void cliente.invalidateQueries({ queryKey: ['torneo', torneo.id] });
      }
    }
  });

  const errorJornadas = errors.jornadas?.message ?? errors.jornadas?.root?.message;

  return (
    <form
      onSubmit={(e) => void enviar(e)}
      noValidate
      className="grid gap-7 rounded-lg border border-regla bg-hoja p-4 lg:p-6"
      aria-label={torneo ? 'Editar torneo' : 'Nuevo torneo'}
    >
      <AvisoError error={error}>
        {error?.code === 'ESTADO_INVALIDO' && (
          <p className="mt-1 text-tinta">
            El torneo ya no está en un estado que permita este cambio. Actualizamos los datos de la
            pantalla.
          </p>
        )}
      </AvisoError>

      <Seccion titulo="Datos del torneo">
        <Seleccion
          etiqueta="Circuito"
          error={errors.circuitoId?.message}
          ayuda={bloqueaTipoCircuito ? motivoCircuitoTipo : undefined}
          disabled={bloqueaTipoCircuito}
          {...register('circuitoId')}
        >
          <option value="">Elegí un circuito</option>
          {circuitos.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nombre}
            </option>
          ))}
        </Seleccion>
        <Campo
          etiqueta="Nombre del torneo"
          error={errors.nombre?.message}
          {...register('nombre')}
        />
        <Seleccion
          etiqueta="Tipo de torneo"
          error={errors.tipo?.message}
          ayuda={bloqueaTipoCircuito ? motivoCircuitoTipo : undefined}
          disabled={bloqueaTipoCircuito}
          {...register('tipo')}
        >
          <option value="">Elegí un tipo</option>
          {tiposTorneo.map((t) => (
            <option key={t} value={t}>
              {nombreTipo[t]}
            </option>
          ))}
        </Seleccion>
      </Seccion>

      <Seccion titulo="Inscripción">
        <Campo
          etiqueta="Cupo de parejas (de 3 a 64)"
          type="number"
          inputMode="numeric"
          error={errors.cupoParejas?.message}
          {...register('cupoParejas')}
        />
        {torneo && torneo.parejasConfirmadas > 0 && (
          <Ayuda>{`Hay ${torneo.parejasConfirmadas} parejas confirmadas: el cupo no puede ser menor.`}</Ayuda>
        )}
        <Campo
          etiqueta="Cierre de la inscripción"
          type="datetime-local"
          disabled={bloqueaCierre}
          error={errors.inscripcionCierraEn?.message}
          {...register('inscripcionCierraEn')}
        />
        {bloqueaCierre && (
          <Ayuda>
            Con la inscripción cerrada la fecha no se edita acá: para cambiarla, reabrí la
            inscripción desde el torneo.
          </Ayuda>
        )}
      </Seccion>

      <Seccion titulo="Sede">
        <Seleccion
          etiqueta="Sede principal"
          error={errors.complejoId?.message}
          {...register('complejoId', { onChange: (e) => cambiarSede(e.target.value as string) })}
        >
          <option value="">Elegí una sede</option>
          {complejos.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nombre}
            </option>
          ))}
        </Seleccion>
      </Seccion>

      <Seccion titulo="Canchas">
        <p className="text-aclaracion text-tinta-2">
          Podés sumar canchas de otros complejos. Tiene que haber al menos una de la sede principal.
        </p>
        {complejos.map((c) => (
          <fieldset key={c.id} className="rounded-md border border-regla bg-blanco px-3 pb-2">
            <legend className="px-1 font-bold">
              {c.nombre}
              {c.id === complejoId && ' (sede principal)'}
            </legend>
            {c.canchas.length === 0 && <p>Este complejo no tiene canchas cargadas.</p>}
            {c.canchas.map((cancha) => (
              <label key={cancha.id} className="flex min-h-11 items-center gap-3">
                <input
                  type="checkbox"
                  className="size-5 accent-tinta"
                  checked={canchaIds.includes(cancha.id)}
                  onChange={(e) => marcar(cancha.id, e.target.checked)}
                />
                {cancha.nombre}
              </label>
            ))}
          </fieldset>
        ))}
        {errors.canchaIds && (
          <p role="alert" className="text-aclaracion font-bold text-rojo">
            {errors.canchaIds.message ?? errors.canchaIds.root?.message}
          </p>
        )}
      </Seccion>

      <Seccion titulo="Jornadas">
        <p className="text-aclaracion text-tinta-2">
          Los días y horarios en que se juega. Cada franja tiene que durar al menos 90 minutos.
        </p>
        {errorJornadas && (
          <p role="alert" className="text-aclaracion font-bold text-rojo">
            {errorJornadas}
          </p>
        )}
        {jornadas.fields.map((campo, i) => (
          <fieldset
            key={campo.id}
            className="grid gap-3 rounded-md border border-regla bg-blanco p-3 sm:grid-cols-2"
          >
            <legend className="px-1 font-bold">Jornada {i + 1}</legend>
            <Campo
              etiqueta={`Inicio de la jornada ${i + 1}`}
              type="datetime-local"
              error={errors.jornadas?.[i]?.inicio?.message}
              {...register(`jornadas.${i}.inicio`)}
            />
            <Campo
              etiqueta={`Fin de la jornada ${i + 1}`}
              type="datetime-local"
              error={errors.jornadas?.[i]?.fin?.message}
              {...register(`jornadas.${i}.fin`)}
            />
            <Boton
              variante="secundario"
              className="min-h-11! sm:col-span-2 sm:w-fit!"
              disabled={jornadas.fields.length === 1}
              onClick={() => jornadas.remove(i)}
            >
              {`Quitar la jornada ${i + 1}`}
            </Boton>
          </fieldset>
        ))}
        <Boton variante="secundario" onClick={() => jornadas.append({ inicio: '', fin: '' })}>
          Agregar jornada
        </Boton>
      </Seccion>

      <div className="grid gap-2.5 border-t-2 border-tinta pt-5 sm:flex sm:[&>button]:w-auto sm:[&>button]:px-6">
        <Boton type="submit" enviando={formState.isSubmitting}>
          {torneo ? 'Guardar cambios' : 'Crear torneo'}
        </Boton>
        <Boton variante="secundario" disabled={formState.isSubmitting} onClick={alCancelar}>
          Cancelar
        </Boton>
      </div>
    </form>
  );
}

type ErrorApiEstado = ReturnType<typeof errorDeEnvio> | null;

/** Trae circuitos y complejos (EC-42) y recién ahí muestra el formulario. */
export function FormTorneoCargado(props: Omit<Props, 'circuitos' | 'complejos'>) {
  const circuitos = useQuery({ queryKey: ['circuitos'], queryFn: listarCircuitos });
  const complejos = useQuery({ queryKey: ['complejos'], queryFn: listarComplejos });
  return (
    <Carga
      consulta={circuitos}
      vacio={
        <>
          Primero creá un circuito. <Enlace to="/panel">Ir a mis circuitos</Enlace>
        </>
      }
    >
      {(cs) => (
        <Carga
          consulta={complejos}
          vacio={
            <>
              Primero cargá un complejo con canchas. <Enlace to="/complejos">Ir a complejos</Enlace>
            </>
          }
        >
          {(cx) => <FormTorneo {...props} circuitos={cs} complejos={cx} />}
        </Carga>
      )}
    </Carga>
  );
}

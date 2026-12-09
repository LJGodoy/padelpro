import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { useForm } from 'react-hook-form';
import type { FieldValues, UseFormReturn } from 'react-hook-form';
import { circuitoEntradaSchema, complejoEntradaSchema, tiposTorneo, z } from '@padelpro/shared';
import type { CircuitoEntrada, ComplejoEntrada } from '@padelpro/shared';
import type { ErrorApi } from '../../api/cliente';
import { Boton } from '../../components/Boton';
import { Campo } from '../../components/Campo';
import { AvisoError, errorDeEnvio } from '../cuentas/formulario';
import { nombreTipo } from '../torneos/etiquetas';
import { crearCircuito, crearComplejo, editarComplejo } from './api';

type Clave = 'circuitos' | 'complejos';

/** Envía el formulario, marca los campos que el servidor señala y refresca la lista (EC-42). */
function useEnvio<T extends FieldValues>(
  form: UseFormReturn<T>,
  campos: readonly string[],
  clave: Clave,
  accion: (datos: T) => Promise<unknown>,
  alTerminar: () => void,
) {
  const cliente = useQueryClient();
  const [error, setErrorApi] = useState<ErrorApi | null>(null);
  const enviar = form.handleSubmit(async (datos) => {
    setErrorApi(null);
    try {
      await accion(datos);
      await cliente.invalidateQueries({ queryKey: [clave] });
      alTerminar();
    } catch (e) {
      setErrorApi(errorDeEnvio(e, form.setError, campos));
    }
  });
  return { error, enviar: (e: FormEvent) => void enviar(e) };
}

interface Acciones {
  alTerminar: () => void;
  alCancelar: () => void;
}

function Botones({
  textoEnviar,
  enviando,
  alCancelar,
}: {
  textoEnviar: string;
  enviando: boolean;
  alCancelar: () => void;
}) {
  return (
    <div className="grid gap-2.5">
      <Boton type="submit" enviando={enviando}>
        {textoEnviar}
      </Boton>
      <Boton variante="secundario" disabled={enviando} onClick={alCancelar}>
        Cancelar
      </Boton>
    </div>
  );
}

const estiloForm = 'mb-4 grid gap-4 rounded-lg border border-regla bg-hoja p-4';

// RN-01 (la validación de verdad es circuitoEntradaSchema): solo se usa para decir el rango en la etiqueta.
const RANGOS = { PURA: '1 a 8', SUMA: '2 a 16' } as const;

export function FormCircuito({ alTerminar, alCancelar }: Acciones) {
  const form = useForm<CircuitoEntrada>({
    resolver: zodResolver(circuitoEntradaSchema),
    defaultValues: { tipo: 'MASCULINO', tipoCategoria: 'PURA' },
  });
  const { register, formState } = form;
  const tipo = form.watch('tipoCategoria');
  const { error, enviar } = useEnvio(
    form,
    ['nombre', 'tipo', 'tipoCategoria', 'valorCategoria'],
    'circuitos',
    crearCircuito,
    alTerminar,
  );
  return (
    <form onSubmit={enviar} noValidate className={estiloForm} aria-label="Nuevo circuito">
      <AvisoError error={error} />
      <Campo
        etiqueta="Nombre del circuito"
        error={formState.errors.nombre?.message}
        {...register('nombre')}
      />
      <div>
        <label htmlFor="tipo-torneos" className="mb-1.5 block">
          Tipo de torneos
        </label>
        <select
          id="tipo-torneos"
          aria-describedby="ayuda-tipo-torneos"
          className="min-h-[50px] w-full rounded-lg border border-borde bg-blanco px-3 text-comun"
          {...register('tipo')}
        >
          {tiposTorneo.map((t) => (
            <option key={t} value={t}>
              {nombreTipo[t]}
            </option>
          ))}
        </select>
        <p id="ayuda-tipo-torneos" className="mt-1.5 text-aclaracion text-tinta-2">
          Todos los torneos y el ranking del circuito son de este tipo. No se puede cambiar después.
        </p>
      </div>
      <div>
        <label htmlFor="tipo-categoria" className="mb-1.5 block">
          Tipo de categoría
        </label>
        <select
          id="tipo-categoria"
          className="min-h-[50px] w-full rounded-lg border border-borde bg-blanco px-3 text-comun"
          {...register('tipoCategoria')}
        >
          <option value="PURA">Pura (una sola categoría)</option>
          <option value="SUMA">Suma (de los dos jugadores)</option>
        </select>
      </div>
      <Campo
        etiqueta={`Valor (de ${RANGOS[tipo]})`}
        type="number"
        inputMode="numeric"
        error={formState.errors.valorCategoria?.message}
        {...register('valorCategoria')}
      />
      <Botones
        textoEnviar="Crear circuito"
        enviando={formState.isSubmitting}
        alCancelar={alCancelar}
      />
    </form>
  );
}

interface PropsNombre extends Acciones {
  etiqueta: string;
  textoEnviar: string;
  esquema: z.ZodType<{ nombre: string }>;
  clave: Clave;
  inicial?: string;
  accion: (datos: { nombre: string }) => Promise<unknown>;
}

/** Formulario de un solo nombre: editar un circuito o agregar una cancha. */
export function FormNombre({
  etiqueta,
  textoEnviar,
  esquema,
  clave,
  inicial = '',
  accion,
  alTerminar,
  alCancelar,
}: PropsNombre) {
  const form = useForm<{ nombre: string }>({
    resolver: zodResolver(esquema),
    defaultValues: { nombre: inicial },
  });
  const { error, enviar } = useEnvio(form, ['nombre'], clave, accion, alTerminar);
  return (
    <form onSubmit={enviar} noValidate className={estiloForm}>
      <AvisoError error={error} />
      <Campo
        etiqueta={etiqueta}
        error={form.formState.errors.nombre?.message}
        {...form.register('nombre')}
      />
      <Botones
        textoEnviar={textoEnviar}
        enviando={form.formState.isSubmitting}
        alCancelar={alCancelar}
      />
    </form>
  );
}

interface PropsComplejo extends Acciones {
  /** Con id se edita ese complejo; sin id se crea uno. */
  complejo?: { id: string; nombre: string; direccion: string };
}

export function FormComplejo({ complejo, alTerminar, alCancelar }: PropsComplejo) {
  const form = useForm<ComplejoEntrada>({
    resolver: zodResolver(complejoEntradaSchema),
    defaultValues: { nombre: complejo?.nombre ?? '', direccion: complejo?.direccion ?? '' },
  });
  const { register, formState } = form;
  const { error, enviar } = useEnvio(
    form,
    ['nombre', 'direccion'],
    'complejos',
    (datos) => (complejo ? editarComplejo(complejo.id, datos) : crearComplejo(datos)),
    alTerminar,
  );
  return (
    <form
      onSubmit={enviar}
      noValidate
      className={estiloForm}
      aria-label={complejo ? 'Editar complejo' : 'Nuevo complejo'}
    >
      <AvisoError error={error} />
      <Campo
        etiqueta="Nombre del complejo"
        error={formState.errors.nombre?.message}
        {...register('nombre')}
      />
      <Campo
        etiqueta="Dirección"
        autoComplete="street-address"
        error={formState.errors.direccion?.message}
        {...register('direccion')}
      />
      <Botones
        textoEnviar={complejo ? 'Guardar cambios' : 'Crear complejo'}
        enviando={formState.isSubmitting}
        alCancelar={alCancelar}
      />
    </form>
  );
}

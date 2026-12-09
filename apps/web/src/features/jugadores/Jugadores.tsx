import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { keepPreviousData } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { ErrorApi } from '../../api/cliente';
import { Boton } from '../../components/Boton';
import { Campo } from '../../components/Campo';
import { Carga } from '../../components/Carga';
import { AvisoError, Pantalla, errorDeEnvio } from '../cuentas/formulario';
import { Seleccion } from '../torneos/FormTorneo';
import { ORDINALES } from '../circuitos/Panel';
import {
  TAMANO_PAGINA,
  editarJugador,
  jugadorEdicionSchema,
  listarJugadores,
  verCategorias,
} from './api';
import type { Jugador, JugadorEdicion } from './api';

const CAMPOS = ['nombre', 'apellido', 'sexo', 'categoria', 'telefono'] as const;
const CATEGORIAS = [1, 2, 3, 4, 5, 6, 7, 8];
const fecha = (iso: string) => new Date(iso).toLocaleDateString('es-AR');

function FormJugador({ jugador, alCerrar }: { jugador: Jugador; alCerrar: () => void }) {
  const cliente = useQueryClient();
  const [error, setErrorApi] = useState<ErrorApi | null>(null);
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(jugadorEdicionSchema),
    defaultValues: {
      nombre: jugador.nombre,
      apellido: jugador.apellido,
      sexo: jugador.sexo,
      categoria: jugador.categoria,
      telefono: jugador.telefono,
    },
  });
  const enviar = handleSubmit(async (datos) => {
    setErrorApi(null);
    try {
      await editarJugador(jugador.id, datos as JugadorEdicion);
      await cliente.invalidateQueries({ queryKey: ['jugadores'] });
      alCerrar();
    } catch (e) {
      setErrorApi(errorDeEnvio(e, setError, CAMPOS));
    }
  });
  const { errors } = formState;
  return (
    <form
      onSubmit={(e) => void enviar(e)}
      noValidate
      aria-label={`Editar a ${jugador.nombre} ${jugador.apellido}`}
      className="grid gap-3 border-t border-regla-2 p-4"
    >
      <AvisoError error={error} />
      <Campo etiqueta="Nombre" error={errors.nombre?.message} {...register('nombre')} />
      <Campo etiqueta="Apellido" error={errors.apellido?.message} {...register('apellido')} />
      <Seleccion etiqueta="Sexo" error={errors.sexo?.message} {...register('sexo')}>
        <option value="FEMENINO">Femenino</option>
        <option value="MASCULINO">Masculino</option>
      </Seleccion>
      <Seleccion
        etiqueta="Categoría"
        error={errors.categoria?.message}
        ayuda="Cambiarla no modifica los torneos ya jugados."
        {...register('categoria')}
      >
        {CATEGORIAS.map((c) => (
          <option key={c} value={c}>
            {ORDINALES[c]}
          </option>
        ))}
      </Seleccion>
      <Campo
        etiqueta="Teléfono"
        type="tel"
        error={errors.telefono?.message}
        {...register('telefono')}
      />
      <div className="grid gap-2.5 sm:grid-cols-2">
        <Boton type="submit" enviando={formState.isSubmitting}>
          Guardar
        </Boton>
        <Boton variante="secundario" disabled={formState.isSubmitting} onClick={alCerrar}>
          Cancelar
        </Boton>
      </div>
    </form>
  );
}

function Historial({ jugador }: { jugador: Jugador }) {
  const consulta = useQuery({
    queryKey: ['jugadores', jugador.id, 'categorias'],
    queryFn: () => verCategorias(jugador.id),
  });
  return (
    <div className="border-t border-regla-2 p-4">
      <Carga consulta={consulta} vacio="Todavía no cambió de categoría.">
        {(cambios) => (
          <ul
            aria-label={`Historial de ${jugador.nombre} ${jugador.apellido}`}
            className="grid gap-1.5 text-aclaracion"
          >
            {cambios.map((c, i) => (
              <li key={i}>
                {fecha(c.cambiadaEn)}: de {ORDINALES[c.categoriaAnterior]} a{' '}
                {ORDINALES[c.categoriaNueva]} ({c.cambiadaPor})
              </li>
            ))}
          </ul>
        )}
      </Carga>
    </div>
  );
}

export function Jugadores() {
  const [texto, setTexto] = useState('');
  const [buscar, setBuscar] = useState('');
  const [pagina, setPagina] = useState(1);
  // Un solo jugador con algo abierto a la vez.
  const [abierto, setAbierto] = useState<{ id: string; modo: 'editar' | 'historial' } | null>(null);
  const consulta = useQuery({
    queryKey: ['jugadores', buscar, pagina],
    queryFn: () => listarJugadores(buscar, pagina),
    placeholderData: keepPreviousData,
  });
  const totalPaginas = Math.max(1, Math.ceil((consulta.data?.total ?? 0) / TAMANO_PAGINA));

  return (
    <Pantalla titulo="Jugadores" ancho="ancho">
      <form
        role="search"
        className="grid max-w-2xl items-end gap-2.5 sm:grid-cols-[minmax(0,1fr)_auto]"
        onSubmit={(e) => {
          e.preventDefault();
          setBuscar(texto.trim());
          setPagina(1);
        }}
      >
        <Campo
          etiqueta="Buscar por nombre, apellido o DNI"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
        />
        <Boton type="submit" variante="secundario" className="sm:px-8">
          Buscar
        </Boton>
      </form>
      <p className="mt-3 mb-5 max-w-2xl text-aclaracion text-tinta-2">
        La categoría es tuya: cambiarla no modifica los torneos ya jugados ni al mismo DNI con otro
        dueño.
      </p>
      <Carga
        consulta={{ ...consulta, data: consulta.data?.data }}
        vacio={
          buscar ? 'No encontramos jugadores con esa búsqueda.' : 'Todavía no tenés jugadores.'
        }
      >
        {(jugadores) => (
          <ul className="mb-5 grid items-start gap-3 md:grid-cols-2 xl:grid-cols-3">
            {jugadores.map((j) => {
              const editando = abierto?.id === j.id && abierto.modo === 'editar';
              const viendoHistorial = abierto?.id === j.id && abierto.modo === 'historial';
              return (
                <li key={j.id} className="flex flex-col rounded-lg border border-regla bg-hoja">
                  <div className="p-4">
                    <h2 className="titular text-[1.5rem]">
                      {j.nombre} {j.apellido}
                    </h2>
                    <p className="mt-1 text-tinta-2">
                      DNI {j.dni} · {ORDINALES[j.categoria]} · {j.telefono}
                    </p>
                  </div>
                  {editando ? (
                    <FormJugador jugador={j} alCerrar={() => setAbierto(null)} />
                  ) : (
                    <div className="flex border-t border-regla-2 text-[0.9rem] font-semibold">
                      <button
                        type="button"
                        aria-label={`Editar a ${j.nombre} ${j.apellido}`}
                        onClick={() => setAbierto({ id: j.id, modo: 'editar' })}
                        className="min-h-12 flex-1 px-4 hover:bg-papel"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        aria-label={`Ver historial de ${j.nombre} ${j.apellido}`}
                        aria-expanded={viendoHistorial}
                        onClick={() =>
                          setAbierto(viendoHistorial ? null : { id: j.id, modo: 'historial' })
                        }
                        className="min-h-12 flex-1 border-l border-regla-2 px-4 text-tinta-2 hover:bg-papel hover:text-tinta"
                      >
                        {viendoHistorial ? 'Ocultar historial' : 'Historial de categoría'}
                      </button>
                    </div>
                  )}
                  {viendoHistorial && <Historial jugador={j} />}
                </li>
              );
            })}
          </ul>
        )}
      </Carga>
      {totalPaginas > 1 && (
        <div className="mx-auto grid max-w-md grid-cols-[1fr_auto_1fr] items-center gap-3">
          <Boton variante="secundario" disabled={pagina <= 1} onClick={() => setPagina(pagina - 1)}>
            Anterior
          </Boton>
          <p className="cifra text-center font-semibold">
            Página {pagina} de {totalPaginas}
          </p>
          <Boton
            variante="secundario"
            disabled={pagina >= totalPaginas}
            onClick={() => setPagina(pagina + 1)}
          >
            Siguiente
          </Boton>
        </div>
      )}
    </Pantalla>
  );
}

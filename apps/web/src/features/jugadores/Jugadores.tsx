import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { keepPreviousData } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { ErrorApi } from '../../api/cliente';
import { Boton } from '../../components/Boton';
import { Campo } from '../../components/Campo';
import { Carga } from '../../components/Carga';
import { AvisoError, Enlace, Pantalla, errorDeEnvio } from '../cuentas/formulario';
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
      className="mt-3 grid gap-3"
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
      <Boton type="submit" enviando={formState.isSubmitting}>
        Guardar
      </Boton>
      <Boton variante="secundario" disabled={formState.isSubmitting} onClick={alCerrar}>
        Cancelar
      </Boton>
    </form>
  );
}

function Historial({ jugador }: { jugador: Jugador }) {
  const consulta = useQuery({
    queryKey: ['jugadores', jugador.id, 'categorias'],
    queryFn: () => verCategorias(jugador.id),
  });
  return (
    <div className="mt-3">
      <Carga consulta={consulta} vacio="Todavía no cambió de categoría.">
        {(cambios) => (
          <ul
            aria-label={`Historial de ${jugador.nombre} ${jugador.apellido}`}
            className="grid gap-1"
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
    <Pantalla titulo="Jugadores">
      <form
        role="search"
        className="mb-4 grid gap-2.5"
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
        <Boton type="submit" variante="secundario">
          Buscar
        </Boton>
      </form>
      <p className="mb-4 text-aclaracion text-secundario">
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
          <ul className="mb-4 grid gap-3">
            {jugadores.map((j) => (
              <li key={j.id} className="rounded-lg border border-linea p-4">
                <h2 className="text-subtitulo">
                  {j.nombre} {j.apellido}
                </h2>
                <p>
                  DNI {j.dni} · {ORDINALES[j.categoria]} · {j.telefono}
                </p>
                {abierto?.id === j.id && abierto.modo === 'editar' ? (
                  <FormJugador jugador={j} alCerrar={() => setAbierto(null)} />
                ) : (
                  <div className="mt-3 grid gap-2.5">
                    <Boton
                      variante="secundario"
                      aria-label={`Editar a ${j.nombre} ${j.apellido}`}
                      onClick={() => setAbierto({ id: j.id, modo: 'editar' })}
                    >
                      Editar
                    </Boton>
                    <Boton
                      variante="secundario"
                      aria-label={`Ver historial de ${j.nombre} ${j.apellido}`}
                      onClick={() =>
                        setAbierto(
                          abierto?.id === j.id && abierto.modo === 'historial'
                            ? null
                            : { id: j.id, modo: 'historial' },
                        )
                      }
                    >
                      {abierto?.id === j.id && abierto.modo === 'historial'
                        ? 'Ocultar historial'
                        : 'Historial de categoría'}
                    </Boton>
                  </div>
                )}
                {abierto?.id === j.id && abierto.modo === 'historial' && <Historial jugador={j} />}
              </li>
            ))}
          </ul>
        )}
      </Carga>
      {totalPaginas > 1 && (
        <div className="mb-4 grid grid-cols-2 gap-2.5">
          <Boton variante="secundario" disabled={pagina <= 1} onClick={() => setPagina(pagina - 1)}>
            Anterior
          </Boton>
          <Boton
            variante="secundario"
            disabled={pagina >= totalPaginas}
            onClick={() => setPagina(pagina + 1)}
          >
            Siguiente
          </Boton>
          <p className="col-span-2 text-center text-aclaracion">
            Página {pagina} de {totalPaginas}
          </p>
        </div>
      )}
      <Enlace to="/panel">Volver al panel</Enlace>
    </Pantalla>
  );
}

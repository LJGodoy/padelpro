import { useQuery } from '@tanstack/react-query';
import { circuitoEdicionSchema } from '@padelpro/shared';
import type { Circuito } from '@padelpro/shared';
import { useState } from 'react';
import { Link } from 'react-router';
import { Boton } from '../../components/Boton';
import { Carga } from '../../components/Carga';
import { Pantalla } from '../cuentas/formulario';
import { useUsuario } from '../cuentas/Sesion';
import { nombreTipo } from '../torneos/etiquetas';
import { editarCircuito, listarCircuitos } from './api';
import { FormCircuito, FormNombre } from './formularios';

export const ORDINALES = ['', '1ra', '2da', '3ra', '4ta', '5ta', '6ta', '7ma', '8va'];

/** "Pura 6ta" o "Suma 12", como lo escribe la documentación. */
export const nombreCategoria = (c: Pick<Circuito, 'tipoCategoria' | 'valorCategoria'>) =>
  c.tipoCategoria === 'PURA'
    ? `Pura ${ORDINALES[c.valorCategoria] ?? c.valorCategoria}`
    : `Suma ${c.valorCategoria}`;

export function Panel() {
  const usuario = useUsuario();
  const consulta = useQuery({ queryKey: ['circuitos'], queryFn: listarCircuitos });
  // Un solo formulario abierto a la vez: 'nuevo' o el id del circuito que se edita.
  const [abierto, setAbierto] = useState<string | null>(null);
  const cerrar = () => setAbierto(null);

  return (
    <Pantalla
      titulo="Mis circuitos"
      ancho="ancho"
      miga={<>Hola, {usuario?.nombre}.</>}
      acciones={
        abierto !== 'nuevo' && (
          <Boton
            className="min-h-10 px-3.5 text-[0.9rem]"
            disabled={abierto !== null}
            onClick={() => setAbierto('nuevo')}
          >
            <span aria-hidden="true">+</span> Nuevo circuito
          </Boton>
        )
      }
    >
      {abierto === 'nuevo' && (
        <div className="mb-6 max-w-xl">
          <FormCircuito alTerminar={cerrar} alCancelar={cerrar} />
        </div>
      )}
      <Carga consulta={consulta} vacio="Todavía no cargaste circuitos.">
        {(circuitos) => (
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {circuitos.map((c) => (
              <li key={c.id} className="flex flex-col rounded-lg border border-regla bg-hoja">
                <div className="flex-1 p-4">
                  <p className="rotulo font-bold text-azul">
                    {nombreTipo[c.tipo]} · {nombreCategoria(c)}
                  </p>
                  <h2 className="titular mt-1 text-[1.75rem]">{c.nombre}</h2>
                  <p className="mt-3 break-all text-aclaracion text-tinta-2">
                    Dirección pública: {window.location.origin}/c/{c.slug}
                  </p>
                </div>
                {abierto === c.id ? (
                  <div className="border-t border-regla-2 p-4">
                    <FormNombre
                      etiqueta="Nombre del circuito"
                      textoEnviar="Guardar nombre"
                      esquema={circuitoEdicionSchema}
                      clave="circuitos"
                      inicial={c.nombre}
                      accion={(datos) => editarCircuito(c.id, datos)}
                      alTerminar={cerrar}
                      alCancelar={cerrar}
                    />
                    <p className="text-aclaracion text-tinta-2">
                      La dirección pública no cambia al editar el nombre.
                    </p>
                  </div>
                ) : (
                  <div className="flex border-t border-regla-2 text-[0.9rem] font-semibold">
                    <Link
                      to={`/circuitos/${c.id}`}
                      className="flex min-h-12 flex-1 items-center justify-between gap-2 px-4 hover:bg-papel"
                    >
                      Torneos de {c.nombre}{' '}
                      <span aria-hidden="true" className="cifra text-lg">
                        →
                      </span>
                    </Link>
                    <button
                      type="button"
                      aria-label={`Editar nombre de ${c.nombre}`}
                      disabled={abierto !== null}
                      onClick={() => setAbierto(c.id)}
                      className="min-h-12 border-l border-regla-2 px-4 text-tinta-2 hover:bg-papel hover:text-tinta disabled:opacity-50"
                    >
                      Editar nombre
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Carga>
    </Pantalla>
  );
}

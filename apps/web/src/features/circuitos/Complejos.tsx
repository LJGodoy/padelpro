import { useQuery } from '@tanstack/react-query';
import { canchaEntradaSchema } from '@padelpro/shared';
import { useState } from 'react';
import { Boton } from '../../components/Boton';
import { Carga } from '../../components/Carga';
import { Pantalla } from '../cuentas/formulario';
import { agregarCancha, listarComplejos } from './api';
import { FormComplejo, FormNombre } from './formularios';

const accionTarjeta =
  'flex min-h-12 flex-1 items-center justify-center px-4 text-[0.9rem] font-semibold hover:bg-papel disabled:opacity-50';

export function Complejos() {
  const consulta = useQuery({ queryKey: ['complejos'], queryFn: listarComplejos });
  // Un solo formulario abierto a la vez: 'nuevo', 'editar:<id>' o 'cancha:<id>'.
  const [abierto, setAbierto] = useState<string | null>(null);
  const cerrar = () => setAbierto(null);

  return (
    <Pantalla
      titulo="Complejos y canchas"
      ancho="ancho"
      acciones={
        abierto !== 'nuevo' && (
          <Boton
            className="min-h-10 px-3.5 text-[0.9rem]"
            disabled={abierto !== null}
            onClick={() => setAbierto('nuevo')}
          >
            <span aria-hidden="true">+</span> Nuevo complejo
          </Boton>
        )
      }
    >
      {abierto === 'nuevo' && (
        <div className="max-w-xl">
          <FormComplejo alTerminar={cerrar} alCancelar={cerrar} />
        </div>
      )}
      <Carga consulta={consulta} vacio="Todavía no cargaste complejos.">
        {(complejos) => (
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {complejos.map((c) => (
              <li key={c.id} className="flex flex-col rounded-lg border border-regla bg-hoja">
                <div className="flex-1 p-4">
                  <h2 className="titular text-[1.75rem]">{c.nombre}</h2>
                  <p className="mt-1 text-tinta-2">{c.direccion}</p>
                  <h3 className="rotulo mt-4 text-tinta-2">
                    Canchas <span className="cifra ml-1 text-tinta">{c.canchas.length}</span>
                  </h3>
                  {c.canchas.length === 0 ? (
                    <p className="mt-2">Todavía no cargaste canchas.</p>
                  ) : (
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {c.canchas.map((cancha) => (
                        <li
                          key={cancha.id}
                          className="rounded-md border border-regla bg-blanco px-2.5 py-1 font-semibold"
                        >
                          {cancha.nombre}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                {abierto === `editar:${c.id}` && (
                  <div className="border-t border-regla-2 p-4 pb-0">
                    <FormComplejo complejo={c} alTerminar={cerrar} alCancelar={cerrar} />
                  </div>
                )}
                {abierto === `cancha:${c.id}` && (
                  <div className="border-t border-regla-2 p-4 pb-0">
                    <FormNombre
                      etiqueta="Nombre o número de la cancha"
                      textoEnviar="Agregar cancha"
                      esquema={canchaEntradaSchema}
                      clave="complejos"
                      accion={(datos) => agregarCancha(c.id, datos)}
                      alTerminar={cerrar}
                      alCancelar={cerrar}
                    />
                  </div>
                )}
                {!abierto?.endsWith(c.id) && (
                  <div className="flex border-t border-regla-2">
                    <button
                      type="button"
                      aria-label={`Agregar cancha a ${c.nombre}`}
                      disabled={abierto !== null}
                      onClick={() => setAbierto(`cancha:${c.id}`)}
                      className={accionTarjeta}
                    >
                      Agregar cancha
                    </button>
                    <button
                      type="button"
                      aria-label={`Editar ${c.nombre}`}
                      disabled={abierto !== null}
                      onClick={() => setAbierto(`editar:${c.id}`)}
                      className={`${accionTarjeta} border-l border-regla-2 text-tinta-2 hover:text-tinta`}
                    >
                      Editar complejo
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

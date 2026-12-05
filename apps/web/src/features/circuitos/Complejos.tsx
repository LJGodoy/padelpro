import { useQuery } from '@tanstack/react-query';
import { canchaEntradaSchema } from '@padelpro/shared';
import { useState } from 'react';
import { Boton } from '../../components/Boton';
import { Carga } from '../../components/Carga';
import { Enlace, Pantalla } from '../cuentas/formulario';
import { agregarCancha, listarComplejos } from './api';
import { FormComplejo, FormNombre } from './formularios';

export function Complejos() {
  const consulta = useQuery({ queryKey: ['complejos'], queryFn: listarComplejos });
  // Un solo formulario abierto a la vez: 'nuevo', 'editar:<id>' o 'cancha:<id>'.
  const [abierto, setAbierto] = useState<string | null>(null);
  const cerrar = () => setAbierto(null);

  return (
    <Pantalla titulo="Complejos y canchas">
      <nav className="mb-3 grid justify-items-start">
        <Enlace to="/panel">Volver a mis circuitos</Enlace>
      </nav>
      {abierto === 'nuevo' ? (
        <FormComplejo alTerminar={cerrar} alCancelar={cerrar} />
      ) : (
        <Boton className="mb-5" disabled={abierto !== null} onClick={() => setAbierto('nuevo')}>
          Nuevo complejo
        </Boton>
      )}
      <Carga consulta={consulta} vacio="Todavía no cargaste complejos.">
        {(complejos) => (
          <ul className="grid gap-3">
            {complejos.map((c) => (
              <li key={c.id} className="rounded-lg border border-linea p-4">
                <h2 className="text-subtitulo">{c.nombre}</h2>
                <p>{c.direccion}</p>
                <h3 className="mt-3 font-bold">Canchas</h3>
                {c.canchas.length === 0 ? (
                  <p>Todavía no cargaste canchas.</p>
                ) : (
                  <ul className="list-disc pl-5">
                    {c.canchas.map((cancha) => (
                      <li key={cancha.id}>{cancha.nombre}</li>
                    ))}
                  </ul>
                )}
                <div className="mt-3">
                  {abierto === `editar:${c.id}` && (
                    <FormComplejo complejo={c} alTerminar={cerrar} alCancelar={cerrar} />
                  )}
                  {abierto === `cancha:${c.id}` && (
                    <FormNombre
                      etiqueta="Nombre o número de la cancha"
                      textoEnviar="Agregar cancha"
                      esquema={canchaEntradaSchema}
                      clave="complejos"
                      accion={(datos) => agregarCancha(c.id, datos)}
                      alTerminar={cerrar}
                      alCancelar={cerrar}
                    />
                  )}
                  {!abierto?.endsWith(c.id) && (
                    <div className="grid gap-2.5">
                      <Boton
                        variante="secundario"
                        aria-label={`Agregar cancha a ${c.nombre}`}
                        disabled={abierto !== null}
                        onClick={() => setAbierto(`cancha:${c.id}`)}
                      >
                        Agregar cancha
                      </Boton>
                      <Boton
                        variante="secundario"
                        aria-label={`Editar ${c.nombre}`}
                        disabled={abierto !== null}
                        onClick={() => setAbierto(`editar:${c.id}`)}
                      >
                        Editar complejo
                      </Boton>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Carga>
    </Pantalla>
  );
}

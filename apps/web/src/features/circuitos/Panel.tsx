import { useQuery } from '@tanstack/react-query';
import { circuitoEdicionSchema } from '@padelpro/shared';
import type { Circuito } from '@padelpro/shared';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Boton } from '../../components/Boton';
import { Carga } from '../../components/Carga';
import { cerrarSesion } from '../cuentas/api';
import { Enlace, Pantalla } from '../cuentas/formulario';
import { useUsuario } from '../cuentas/Sesion';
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
  const navegar = useNavigate();
  const consulta = useQuery({ queryKey: ['circuitos'], queryFn: listarCircuitos });
  // Un solo formulario abierto a la vez: 'nuevo' o el id del circuito que se edita.
  const [abierto, setAbierto] = useState<string | null>(null);
  const cerrar = () => setAbierto(null);
  const [saliendo, setSaliendo] = useState(false);
  const salir = async () => {
    setSaliendo(true);
    await cerrarSesion().catch(() => undefined);
    void navegar('/ingresar', { replace: true });
  };

  return (
    <Pantalla titulo="Mis circuitos">
      <p className="mb-5">Hola, {usuario?.nombre}.</p>
      {abierto === 'nuevo' ? (
        <FormCircuito alTerminar={cerrar} alCancelar={cerrar} />
      ) : (
        <Boton className="mb-5" disabled={abierto !== null} onClick={() => setAbierto('nuevo')}>
          Nuevo circuito
        </Boton>
      )}
      <Carga consulta={consulta} vacio="Todavía no cargaste circuitos.">
        {(circuitos) => (
          <ul className="mb-6 grid gap-3">
            {circuitos.map((c) => (
              <li key={c.id} className="rounded-lg border border-linea p-4">
                <h2 className="text-subtitulo">{c.nombre}</h2>
                <p className="font-bold">{nombreCategoria(c)}</p>
                <p className="mt-1 break-all text-aclaracion text-secundario">
                  Dirección pública: {window.location.origin}/c/{c.slug}
                </p>
                <Enlace to={`/circuitos/${c.id}`}>Torneos de {c.nombre}</Enlace>
                {abierto === c.id ? (
                  <div className="mt-3">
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
                    <p className="text-aclaracion text-secundario">
                      La dirección pública no cambia al editar el nombre.
                    </p>
                  </div>
                ) : (
                  <Boton
                    variante="secundario"
                    className="mt-3"
                    aria-label={`Editar nombre de ${c.nombre}`}
                    disabled={abierto !== null}
                    onClick={() => setAbierto(c.id)}
                  >
                    Editar nombre
                  </Boton>
                )}
              </li>
            ))}
          </ul>
        )}
      </Carga>
      <nav className="mb-4 grid justify-items-start">
        <Enlace to="/agenda">Agenda del día</Enlace>
        <Enlace to="/complejos">Complejos y canchas</Enlace>
        <Enlace to="/jugadores">Jugadores</Enlace>
        {usuario?.rol === 'ADMIN' && <Enlace to="/admin">Cuentas de los dueños</Enlace>}
      </nav>
      <Boton variante="secundario" enviando={saliendo} onClick={() => void salir()}>
        Salir
      </Boton>
    </Pantalla>
  );
}

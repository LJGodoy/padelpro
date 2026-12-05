import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router';
import { Boton } from '../../components/Boton';
import { Carga } from '../../components/Carga';
import { listarCircuitos } from '../circuitos/api';
import { Enlace, Pantalla } from '../cuentas/formulario';
import { listarTorneos } from './api';
import { Estado } from './Estado';
import { mostrarFecha, nombreTipo } from './etiquetas';

/** /circuitos/:id: los torneos de un circuito. */
export function ListaTorneos() {
  const { id = '' } = useParams();
  const navegar = useNavigate();
  const circuitos = useQuery({ queryKey: ['circuitos'], queryFn: listarCircuitos });
  const torneos = useQuery({
    queryKey: ['torneos', { circuitoId: id }],
    queryFn: () => listarTorneos(id),
  });
  return (
    <Pantalla titulo="Torneos">
      <nav className="mb-3 grid justify-items-start">
        <Enlace to="/panel">Volver a mis circuitos</Enlace>
      </nav>
      <Carga consulta={circuitos} vacio="Todavía no cargaste circuitos.">
        {(lista) => {
          const circuito = lista.find((c) => c.id === id);
          if (!circuito) return <p role="alert">No encontramos ese circuito.</p>;
          return (
            <>
              <h2 className="text-subtitulo">{circuito.nombre}</h2>
              <p className="mb-5 mt-1 break-all text-aclaracion text-secundario">
                Dirección pública: {window.location.origin}/c/{circuito.slug}
              </p>
              <Boton className="mb-5" onClick={() => void navegar(`/torneos/nuevo?circuito=${id}`)}>
                Nuevo torneo
              </Boton>
              <Carga consulta={torneos} vacio="Este circuito todavía no tiene torneos.">
                {(items) => (
                  <ul className="grid gap-3">
                    {items.map((t) => (
                      <li key={t.id} className="rounded-lg border border-linea p-4">
                        <h3 className="text-subtitulo">
                          <Link
                            to={`/torneos/${t.id}`}
                            className="inline-flex min-h-11 items-center underline"
                          >
                            {t.nombre}
                          </Link>
                        </h3>
                        <Estado estado={t.estado} />
                        <p className="mt-2">
                          {nombreTipo[t.tipo]}: {t.parejasConfirmadas} de {t.cupoParejas} parejas
                          confirmadas
                        </p>
                        <p className="text-aclaracion text-secundario">
                          Cierre de la inscripción: {mostrarFecha(t.inscripcionCierraEn)}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </Carga>
            </>
          );
        }}
      </Carga>
    </Pantalla>
  );
}

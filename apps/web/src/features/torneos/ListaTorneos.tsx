import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router';
import { Boton } from '../../components/Boton';
import { Carga } from '../../components/Carga';
import { listarCircuitos } from '../circuitos/api';
import { Miga, Pantalla } from '../cuentas/formulario';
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
  const existe = circuitos.data?.some((c) => c.id === id) ?? false;
  return (
    <Pantalla
      titulo="Torneos"
      ancho="ancho"
      miga={<Miga to="/panel">Mis circuitos</Miga>}
      acciones={
        existe && (
          <Boton
            className="min-h-10! w-auto! px-3.5 text-[0.9rem]"
            onClick={() => void navegar(`/torneos/nuevo?circuito=${id}`)}
          >
            <span aria-hidden="true">+</span> Nuevo torneo
          </Boton>
        )
      }
    >
      <Carga consulta={circuitos} vacio="Todavía no cargaste circuitos.">
        {(lista) => {
          const circuito = lista.find((c) => c.id === id);
          if (!circuito) return <p role="alert">No encontramos ese circuito.</p>;
          return (
            <>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
                <h2 className="titular text-[1.75rem]">{circuito.nombre}</h2>
                <p className="min-w-0 break-all rounded-md border border-dashed border-tinta-2 px-3 py-2 text-aclaracion text-tinta-2">
                  Dirección pública: {window.location.origin}/c/{circuito.slug}
                </p>
              </div>
              <Carga consulta={torneos} vacio="Este circuito todavía no tiene torneos.">
                {(items) => (
                  <ul className="grid gap-3 md:grid-cols-2">
                    {items.map((t) => {
                      const llenado =
                        t.cupoParejas > 0
                          ? Math.min(100, (t.parejasConfirmadas / t.cupoParejas) * 100)
                          : 0;
                      return (
                        <li
                          key={t.id}
                          className="relative rounded-lg border border-regla bg-hoja p-4 focus-within:ring-2 focus-within:ring-tinta hover:border-tinta"
                        >
                          <div className="flex items-start justify-between gap-4">
                            <div className="min-w-0">
                              <Estado estado={t.estado} />
                              <h3 className="titular mt-1.5 text-[1.5rem] [overflow-wrap:anywhere]">
                                <Link
                                  to={`/torneos/${t.id}`}
                                  className="inline-flex min-h-11 items-center after:absolute after:inset-0 after:content-['']"
                                >
                                  {t.nombre}
                                </Link>
                              </h3>
                            </div>
                            <p
                              aria-hidden="true"
                              className="cifra shrink-0 text-right text-[2.25rem] font-extrabold leading-none"
                            >
                              {t.parejasConfirmadas}
                              <span className="text-[1.25rem] font-semibold text-tinta-2">
                                /{t.cupoParejas}
                              </span>
                            </p>
                          </div>
                          <div
                            aria-hidden="true"
                            className="mt-3 h-1.5 overflow-hidden rounded-full bg-regla-2"
                          >
                            <div className="h-full bg-tinta" style={{ width: `${llenado}%` }} />
                          </div>
                          <p className="mt-2.5 text-tinta-2">
                            {nombreTipo[t.tipo]}: {t.parejasConfirmadas} de {t.cupoParejas} parejas
                            confirmadas
                          </p>
                          <p className="text-aclaracion text-tinta-2">
                            Cierre de la inscripción: {mostrarFecha(t.inscripcionCierraEn)}
                          </p>
                        </li>
                      );
                    })}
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

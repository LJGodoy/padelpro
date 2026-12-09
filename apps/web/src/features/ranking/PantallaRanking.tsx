import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useSearchParams } from 'react-router';
import type { Circuito, TipoTorneo } from '@padelpro/shared';
import { Carga } from '../../components/Carga';
import { nombreCategoria } from '../circuitos/Panel';
import { listarCircuitos } from '../circuitos/api';
import { Enlace, Pantalla } from '../cuentas/formulario';
import { nombreTipo } from '../torneos/etiquetas';
import { fuenteDelDueno } from './api';
import { RankingCircuito } from './Ranking';

const ORDEN: readonly TipoTorneo[] = ['MASCULINO', 'FEMENINO', 'MIXTO'];

/** /ranking: los circuitos del dueño por tipo; el ranking del elegido (?circuito=<id>) con filtro de año. */
export function PantallaRanking() {
  const consulta = useQuery({ queryKey: ['circuitos'], queryFn: listarCircuitos });
  const [params, setParams] = useSearchParams();
  const grupos = useMemo(
    () =>
      ORDEN.map((tipo) => ({
        tipo,
        circuitos: (consulta.data ?? []).filter((c) => c.tipo === tipo),
      })).filter((g) => g.circuitos.length > 0),
    [consulta.data],
  );
  const todos: Circuito[] = grupos.flatMap((g) => g.circuitos);
  const pedido = params.get('circuito');
  const elegido = todos.find((c) => c.id === pedido) ?? todos[0];

  return (
    <Pantalla titulo="Ranking" ancho="ancho" miga="Posiciones por circuito y año.">
      <Carga
        consulta={consulta}
        vacio={
          <>
            Todavía no tenés circuitos. <Enlace to="/panel">Creá uno en Mis circuitos</Enlace>
          </>
        }
      >
        {() => (
          <div className="grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-10">
            <nav aria-label="Circuitos" className="grid content-start gap-4">
              {grupos.map((g) => (
                <section key={g.tipo} aria-labelledby={`grupo-${g.tipo}`}>
                  <h2 id={`grupo-${g.tipo}`} className="rotulo border-b-2 border-tinta pb-1.5">
                    {nombreTipo[g.tipo]}
                  </h2>
                  <ul className="mt-2 grid gap-1.5">
                    {g.circuitos.map((c) => (
                      <li key={c.id}>
                        <button
                          type="button"
                          aria-pressed={c.id === elegido?.id}
                          onClick={() => setParams({ circuito: c.id }, { replace: true })}
                          className={`flex min-h-11 w-full flex-col justify-center rounded-md border px-3 py-1.5 text-left ${
                            c.id === elegido?.id
                              ? 'border-tinta bg-tinta text-blanco'
                              : 'border-regla bg-hoja hover:border-tinta'
                          }`}
                        >
                          <span className="font-semibold">{c.nombre}</span>
                          <span
                            className={`text-aclaracion ${c.id === elegido?.id ? 'text-blanco/80' : 'text-tinta-2'}`}
                          >
                            {nombreCategoria(c)}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </nav>
            {elegido && (
              <section aria-label={`Ranking de ${elegido.nombre}`} className="min-w-0">
                {/* Con key, al cambiar de circuito el año vuelve al en curso. */}
                <RankingCircuito
                  key={elegido.id}
                  fuente={fuenteDelDueno(elegido.id)}
                  etiqueta={elegido.nombre}
                />
              </section>
            )}
          </div>
        )}
      </Carga>
    </Pantalla>
  );
}

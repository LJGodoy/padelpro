import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { ErrorApi } from '../../api/cliente';
import { Carga } from '../../components/Carga';
import { Titulo } from '../../components/Titulo';
import { nombreCategoria } from '../circuitos/Panel';
import { Estado } from '../torneos/Estado';
import { nombreTipo } from '../torneos/etiquetas';
import { fuentePublica } from '../ranking/api';
import { RankingCircuito } from '../ranking/Ranking';
import { verCircuitoPublico } from './api';
import { EncabezadoPublico } from './Encabezado';

/** /c/:slug: torneos y ranking de un circuito, sin sesión (P-12). */
export function Circuito() {
  const { slug = '' } = useParams();
  const consulta = useQuery({
    queryKey: ['publico', 'circuito', slug],
    queryFn: () => verCircuitoPublico(slug),
  });
  if (consulta.error instanceof ErrorApi && consulta.error.code === 'NO_ENCONTRADO') {
    return (
      <main>
        <Titulo texto="Circuito no encontrado" />
        <EncabezadoPublico titulo="No encontramos este circuito" ancho="angosto" />
        <p className="mx-auto w-full max-w-xl px-5 py-6 lg:px-8">
          Revisá que el link esté completo o pedile uno nuevo al organizador.
        </p>
      </main>
    );
  }
  return (
    <Carga consulta={consulta} vacio="">
      {(c) => (
        <main>
          <Titulo texto={c.nombre} />
          <EncabezadoPublico
            titulo={c.nombre}
            rotulo={`${nombreTipo[c.tipo]} · ${nombreCategoria(c)}`}
          />
          <div className="mx-auto grid w-full max-w-5xl gap-8 px-5 py-6 lg:grid-cols-[20rem_1fr] lg:gap-12 lg:px-8 lg:py-8">
            <section aria-labelledby="titulo-torneos" className="content-start">
              <h2 id="titulo-torneos" className="titular text-[2rem]">
                Torneos
              </h2>
              {c.torneos.length === 0 ? (
                <p className="mt-3">Todavía no hay torneos publicados.</p>
              ) : (
                <ul className="mt-3 rounded-lg border border-regla bg-hoja">
                  {c.torneos.map((t) => (
                    <li key={t.codigo} className="border-t border-regla-2 first:border-t-0">
                      <Link
                        to={`/t/${t.codigo}`}
                        className="grid min-h-11 gap-1 px-4 py-3 hover:bg-papel"
                      >
                        <Estado estado={t.estado} />
                        <span className="titular text-[1.35rem]">{t.nombre}</span>
                        <span className="text-aclaracion text-tinta-2">{nombreTipo[t.tipo]}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section aria-labelledby="titulo-ranking">
              <h2 id="titulo-ranking" className="titular text-[2rem]">
                Ranking
              </h2>
              <div className="mt-3">
                <RankingCircuito fuente={fuentePublica(slug)} etiqueta={c.nombre} />
              </div>
            </section>
          </div>
        </main>
      )}
    </Carga>
  );
}

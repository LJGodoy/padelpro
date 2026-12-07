import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { tiposTorneo } from '@padelpro/shared';
import type { TipoTorneo } from '@padelpro/shared';
import { ErrorApi } from '../../api/cliente';
import { Carga } from '../../components/Carga';
import { Titulo } from '../../components/Titulo';
import { nombreCategoria } from '../circuitos/Panel';
import { nombreEstado, nombreTipo } from '../torneos/etiquetas';
import { verCircuitoPublico, verRanking } from './api';
import type { CircuitoPublico } from '@padelpro/shared';

const estaPagina = 'mx-auto w-full max-w-md px-5 py-6';
const claseSelect =
  'min-h-[50px] w-full rounded-lg border border-borde bg-blanco px-3 text-comun text-negro';

function Ranking({ slug, circuito }: { slug: string; circuito: CircuitoPublico }) {
  // Primero el tipo del último torneo finalizado, que es el que tiene puntos (si no hay, el del
  // primer torneo); el año más reciente con puntos.
  const [tipo, setTipo] = useState<TipoTorneo>(
    (circuito.torneos.find((t) => t.estado === 'FINALIZADO') ?? circuito.torneos[0])?.tipo ??
      tiposTorneo[0],
  );
  const [anioElegido, setAnio] = useState<number>();
  const anios = [...circuito.aniosRanking].sort((a, b) => b - a);
  const anio = anioElegido ?? anios[0];
  const consulta = useQuery({
    queryKey: ['publico', 'ranking', slug, tipo, anio],
    queryFn: () => verRanking(slug, tipo, anio),
  });
  return (
    <section aria-labelledby="titulo-ranking" className="mt-8">
      <h2 id="titulo-ranking" className="text-subtitulo">
        Ranking
      </h2>
      <div className="mt-3 grid gap-3">
        <label className="block">
          <span className="mb-1.5 block">Tipo</span>
          <select
            className={claseSelect}
            value={tipo}
            onChange={(e) => setTipo(e.target.value as TipoTorneo)}
          >
            {tiposTorneo.map((t) => (
              <option key={t} value={t}>
                {nombreTipo[t]}
              </option>
            ))}
          </select>
        </label>
        {anios.length > 0 && (
          <label className="block">
            <span className="mb-1.5 block">Año</span>
            <select
              className={claseSelect}
              value={anio}
              onChange={(e) => setAnio(Number(e.target.value))}
            >
              {anios.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div className="mt-4">
        <Carga consulta={consulta} vacio="Todavía no hay puntos en este ranking.">
          {(filas) => (
            <table className="w-full table-fixed text-aclaracion">
              <caption className="sr-only">
                Ranking {nombreTipo[tipo]} {anio}
              </caption>
              <thead>
                <tr className="text-left">
                  <th className="w-8">#</th>
                  <th>Jugador</th>
                  <th className="w-12">Pts</th>
                  <th className="w-12">Tít.</th>
                  <th className="w-12">Fin.</th>
                </tr>
              </thead>
              <tbody>
                {filas.map((f, i) => (
                  <tr key={i} className="border-t border-linea align-top">
                    <td className="py-2">{f.puesto}</td>
                    <td className="break-words py-2">
                      {f.nombre} {f.apellido}
                    </td>
                    <td className="py-2 font-bold">{f.puntos}</td>
                    <td className="py-2">{f.titulos}</td>
                    <td className="py-2">{f.finales}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Carga>
      </div>
    </section>
  );
}

/** /c/:slug: torneos y ranking de un circuito, sin sesión (P-12). */
export function Circuito() {
  const { slug = '' } = useParams();
  const consulta = useQuery({
    queryKey: ['publico', 'circuito', slug],
    queryFn: () => verCircuitoPublico(slug),
  });
  if (consulta.error instanceof ErrorApi && consulta.error.code === 'NO_ENCONTRADO') {
    return (
      <main className={estaPagina}>
        <Titulo texto="Circuito no encontrado" />
        <h1 tabIndex={-1} className="mb-3 text-titulo outline-none font-stretch-[112%]">
          No encontramos este circuito
        </h1>
        <p>Revisá que el link esté completo o pedile uno nuevo al organizador.</p>
      </main>
    );
  }
  return (
    <Carga consulta={consulta} vacio="">
      {(c) => (
        <main className="min-h-screen bg-verde-oscuro text-blanco">
          <Titulo texto={c.nombre} />
          <div className={estaPagina}>
            <h1 tabIndex={-1} className="text-titulo outline-none font-stretch-[112%]">
              {c.nombre}
            </h1>
            <p className="mt-1">{nombreCategoria(c)}</p>
            <section aria-labelledby="titulo-torneos" className="mt-6">
              <h2 id="titulo-torneos" className="text-subtitulo">
                Torneos
              </h2>
              {c.torneos.length === 0 ? (
                <p className="mt-2">Todavía no hay torneos publicados.</p>
              ) : (
                <ul className="mt-2">
                  {c.torneos.map((t) => (
                    <li key={t.codigo} className="border-t border-linea first:border-t-0">
                      <Link to={`/t/${t.codigo}`} className="block min-h-11 py-2">
                        <span className="block font-bold">{t.nombre}</span>
                        <span className="block text-aclaracion">
                          {nombreTipo[t.tipo]} · {nombreEstado[t.estado]}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <Ranking slug={slug} circuito={c} />
          </div>
        </main>
      )}
    </Carga>
  );
}

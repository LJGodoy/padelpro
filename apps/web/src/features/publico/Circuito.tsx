import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { tiposTorneo } from '@padelpro/shared';
import type { FilaRanking, TipoTorneo } from '@padelpro/shared';
import { ErrorApi } from '../../api/cliente';
import { claseCampo } from '../../components/Campo';
import { Carga } from '../../components/Carga';
import { Titulo } from '../../components/Titulo';
import { nombreCategoria } from '../circuitos/Panel';
import { Estado } from '../torneos/Estado';
import { nombreTipo } from '../torneos/etiquetas';
import { verCircuitoPublico, verRanking } from './api';
import { EncabezadoPublico } from './Encabezado';
import type { CircuitoPublico } from '@padelpro/shared';

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** Los primeros del ranking en tarjetas de tinta; el que va primero lleva la posición en pelota. */
function Podio({ filas, nombre }: { filas: FilaRanking[]; nombre: string }) {
  return (
    <ol aria-label={nombre} className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
      {filas.map((f, i) => (
        <li
          key={i}
          className="flex flex-col rounded-lg border border-tinta bg-tinta p-3 text-blanco last:odd:col-span-2 sm:last:odd:col-span-1"
        >
          <span
            className={`cifra grid size-11 place-items-center text-[1.6rem] font-extrabold leading-none ${f.puesto === 1 ? 'rounded-full bg-pelota text-tinta ring-[1.5px] ring-blanco' : 'text-blanco'}`}
          >
            {f.puesto}
          </span>
          <b className="mt-3 break-words">
            {f.nombre} {f.apellido}
          </b>
          <span className="text-aclaracion text-blanco/75">
            {plural(f.titulos, 'título', 'títulos')} · {plural(f.finales, 'final', 'finales')}
          </span>
          <span className="cifra mt-2 text-xl font-extrabold">{f.puntos} pts</span>
        </li>
      ))}
    </ol>
  );
}

const cabeza = 'rotulo border-b-[1.5px] border-tinta pb-1.5 text-left font-bold text-tinta-2';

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
    <section aria-labelledby="titulo-ranking">
      <h2 id="titulo-ranking" className="titular text-[2rem]">
        Ranking
      </h2>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:max-w-md">
        <label className="block">
          <span className="mb-1.5 block text-aclaracion font-semibold">Tipo</span>
          <select
            className={claseCampo()}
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
            <span className="mb-1.5 block text-aclaracion font-semibold">Año</span>
            <select
              className={claseCampo()}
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
          {(filas) => {
            // El podio son los puestos 1 a 3, con todos los empatados: un empate no se parte.
            const enPodio = filas.filter((f) => f.puesto <= 3).length;
            const resto = filas.slice(enPodio);
            return (
              <div className="grid gap-4">
                <Podio
                  filas={filas.slice(0, enPodio)}
                  nombre={`Podio ${nombreTipo[tipo]} ${anio}`}
                />
                {resto.length > 0 && (
                  <table className="w-full table-fixed text-aclaracion">
                    <caption className="sr-only">
                      Ranking {nombreTipo[tipo]} {anio}
                    </caption>
                    <thead>
                      <tr>
                        <th className={`${cabeza} w-9`}>#</th>
                        <th className={cabeza}>Jugador</th>
                        <th className={`${cabeza} w-12`}>Pts</th>
                        <th className={`${cabeza} w-12`}>Tít.</th>
                        <th className={`${cabeza} w-12`}>Fin.</th>
                      </tr>
                    </thead>
                    <tbody>
                      {resto.map((f, i) => (
                        <tr key={i} className="border-b border-regla align-middle">
                          <td className="cifra py-2.5 text-[1.35rem] font-extrabold leading-none text-tinta-2">
                            {f.puesto}
                          </td>
                          <td className="break-words py-2.5 pr-2 font-semibold">
                            {f.nombre} {f.apellido}
                          </td>
                          <td className="cifra py-2.5 text-base font-extrabold">{f.puntos}</td>
                          <td className="cifra py-2.5">{f.titulos}</td>
                          <td className="cifra py-2.5">{f.finales}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            );
          }}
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
          <EncabezadoPublico titulo={c.nombre} rotulo={nombreCategoria(c)} />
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
            <Ranking slug={slug} circuito={c} />
          </div>
        </main>
      )}
    </Carga>
  );
}

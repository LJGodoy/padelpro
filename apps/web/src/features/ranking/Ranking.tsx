import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import type { FilaRanking, Instancia } from '@padelpro/shared';
import { claseCampo } from '../../components/Campo';
import { Carga } from '../../components/Carga';
import { ORDINALES } from '../circuitos/Panel';
import type { FuenteRanking } from './api';

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

const nombreInstancia: Record<Instancia, string> = {
  CAMPEON: 'Campeón',
  FINALISTA: 'Finalista',
  SEMIFINAL: 'Semifinal',
  CUARTOS: 'Cuartos',
  OCTAVOS: 'Octavos',
  DIECISEISAVOS: '16avos',
  ZONA: 'Zona',
};

const textoCambio = (c: NonNullable<FilaRanking['cambio']>) =>
  `${c.sentido === 'ASCENDIDO' ? 'Ascendido' : 'Descendido'} a ${ORDINALES[c.categoria] ?? c.categoria}`;

/** Los torneos del año donde el jugador sumó puntos, con la instancia y los puntos de cada uno. */
function Detalle({
  fuente,
  fila,
  anio,
}: {
  fuente: FuenteRanking;
  fila: FilaRanking;
  anio: number;
}) {
  const consulta = useQuery({
    queryKey: [...fuente.clave, 'jugador', fila.jugadorId, anio],
    queryFn: () => fuente.detalle(fila.jugadorId, anio),
  });
  return (
    <div className="rounded-md bg-hoja p-3 text-tinta">
      <Carga consulta={consulta} vacio="">
        {(d) =>
          d.torneos.length === 0 ? (
            <p>Sin torneos con puntos en {d.anio}.</p>
          ) : (
            <>
              <ul>
                {d.torneos.map((t, i) => (
                  <li
                    key={i}
                    className="flex items-baseline justify-between gap-3 border-t border-regla-2 py-2 first:border-t-0 first:pt-0"
                  >
                    <span className="min-w-0">
                      <span className="block break-words font-semibold">{t.nombre}</span>
                      <span className="text-aclaracion text-tinta-2">
                        {nombreInstancia[t.instancia]}
                      </span>
                    </span>
                    <span className="cifra shrink-0 text-lg font-extrabold">{t.puntos} pts</span>
                  </li>
                ))}
              </ul>
              <p className="cifra mt-1 flex justify-between border-t-[1.5px] border-tinta pt-2 text-lg font-extrabold">
                <span>Total {d.anio}</span>
                <span>{d.puntos} pts</span>
              </p>
            </>
          )
        }
      </Carga>
    </div>
  );
}

/** Nombre del jugador, en rojo si cambió de categoría; el texto del cambio acompaña (no solo color). */
function Nombre({ fila, oscuro }: { fila: FilaRanking; oscuro?: boolean }) {
  const rojo = oscuro ? 'text-rojo-claro' : 'text-rojo';
  return (
    <span className="block min-w-0 text-left">
      <span className={`break-words font-bold ${fila.cambio ? rojo : ''}`}>
        {fila.nombre} {fila.apellido}
      </span>
      {fila.cambio && (
        <span className={`block text-aclaracion font-semibold ${rojo}`}>
          {textoCambio(fila.cambio)}
        </span>
      )}
    </span>
  );
}

/** El botón que abre y cierra el detalle: lleva el nombre del jugador. */
function Despliegue({
  fila,
  abierto,
  alternar,
  oscuro,
}: {
  fila: FilaRanking;
  abierto: boolean;
  alternar: () => void;
  oscuro?: boolean;
}) {
  return (
    <button
      type="button"
      aria-expanded={abierto}
      onClick={alternar}
      className="flex min-h-11 w-full items-center justify-between gap-2 text-left"
    >
      <Nombre fila={fila} oscuro={oscuro} />
      <span aria-hidden="true" className="cifra shrink-0 text-lg">
        {abierto ? '−' : '+'}
      </span>
      <span className="sr-only">{abierto ? 'Ocultar torneos' : 'Ver torneos'}</span>
    </button>
  );
}

/** Los primeros del ranking en tarjetas de tinta; el que va primero lleva la posición en pelota. */
function TarjetaPodio({
  fila,
  fuente,
  anio,
}: {
  fila: FilaRanking;
  fuente: FuenteRanking;
  anio: number;
}) {
  const [abierto, setAbierto] = useState(false);
  return (
    <li
      className={`flex flex-col rounded-lg border border-tinta bg-tinta p-3 text-blanco last:odd:col-span-2 sm:last:odd:col-span-1 ${abierto ? 'col-span-full' : ''}`}
    >
      <span
        className={`cifra grid size-11 place-items-center text-[1.6rem] font-extrabold leading-none ${fila.puesto === 1 ? 'rounded-full bg-pelota text-tinta ring-[1.5px] ring-blanco' : 'text-blanco'}`}
      >
        {fila.puesto}
      </span>
      <div className="mt-1">
        <Despliegue fila={fila} abierto={abierto} alternar={() => setAbierto(!abierto)} oscuro />
      </div>
      <span className="text-aclaracion text-blanco/75">
        {plural(fila.titulos, 'título', 'títulos')} · {plural(fila.finales, 'final', 'finales')}
      </span>
      <span className="cifra mt-2 text-xl font-extrabold">{fila.puntos} pts</span>
      {abierto && (
        <div className="mt-3">
          <Detalle fuente={fuente} fila={fila} anio={anio} />
        </div>
      )}
    </li>
  );
}

function FilaTabla({
  fila,
  fuente,
  anio,
}: {
  fila: FilaRanking;
  fuente: FuenteRanking;
  anio: number;
}) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <tr className={`align-middle ${abierto ? '' : 'border-b border-regla'}`}>
        <td className="cifra py-1 text-[1.35rem] font-extrabold leading-none text-tinta-2">
          {fila.puesto}
        </td>
        <td className="py-1 pr-2">
          <Despliegue fila={fila} abierto={abierto} alternar={() => setAbierto(!abierto)} />
        </td>
        <td className="cifra py-1 text-base font-extrabold">{fila.puntos}</td>
        <td className="cifra py-1">{fila.titulos}</td>
        <td className="cifra py-1">{fila.finales}</td>
      </tr>
      {abierto && (
        <tr className="border-b border-regla">
          <td colSpan={5} className="pb-3">
            <Detalle fuente={fuente} fila={fila} anio={anio} />
          </td>
        </tr>
      )}
    </>
  );
}

const cabeza = 'rotulo border-b-[1.5px] border-tinta pb-1.5 text-left font-bold text-tinta-2';

/**
 * El ranking de un circuito: filtro de año, podio y tabla, con los torneos de cada jugador a un
 * toque. Lo usan la pantalla del dueño y la página pública. `etiqueta` nombra al ranking para los
 * lectores de pantalla.
 */
export function RankingCircuito({ fuente, etiqueta }: { fuente: FuenteRanking; etiqueta: string }) {
  // Sin año elegido se pide el en curso; la respuesta dice cuál es y qué años hay.
  const [anioElegido, setAnio] = useState<number>();
  const consulta = useQuery({
    queryKey: [...fuente.clave, anioElegido ?? 'actual'],
    queryFn: () => fuente.ranking(anioElegido),
    placeholderData: keepPreviousData,
  });
  return (
    <Carga consulta={consulta} vacio="">
      {({ anio, anios, filas }) => {
        const elegido = anioElegido ?? anio;
        const opciones = anios.includes(elegido) ? anios : [elegido, ...anios];
        // El podio son los puestos 1 a 3, con todos los empatados: un empate no se parte.
        const enPodio = filas.filter((f) => f.puesto <= 3).length;
        return (
          <div className="grid gap-4" aria-busy={consulta.isPlaceholderData}>
            {anios.length > 0 && (
              <label className="block sm:max-w-48">
                <span className="mb-1.5 block text-aclaracion font-semibold">Año</span>
                <select
                  className={claseCampo()}
                  value={elegido}
                  onChange={(e) => setAnio(Number(e.target.value))}
                >
                  {opciones.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {filas.length === 0 ? (
              <p className="rounded-lg border-[1.5px] border-dashed border-regla p-6 text-center text-tinta-2">
                Todavía no hay puntos en este ranking.
              </p>
            ) : (
              <>
                <ol
                  aria-label={`Podio ${etiqueta} ${anio}`}
                  className="grid grid-cols-2 gap-2.5 sm:grid-cols-3"
                >
                  {filas.slice(0, enPodio).map((f) => (
                    <TarjetaPodio key={f.jugadorId} fila={f} fuente={fuente} anio={anio} />
                  ))}
                </ol>
                {filas.length > enPodio && (
                  <table className="w-full table-fixed text-aclaracion">
                    <caption className="sr-only">
                      Ranking {etiqueta} {anio}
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
                      {filas.slice(enPodio).map((f) => (
                        <FilaTabla key={f.jugadorId} fila={f} fuente={fuente} anio={anio} />
                      ))}
                    </tbody>
                  </table>
                )}
              </>
            )}
          </div>
        );
      }}
    </Carga>
  );
}

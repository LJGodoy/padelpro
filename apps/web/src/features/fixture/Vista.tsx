import { mostrarFecha } from '../torneos/etiquetas';
import type { Posicion } from '@padelpro/shared';
import type { Aviso, ParejaPublica, Partido } from './api';
import { comoTermino, nombrePareja } from './Resultado';

// Piezas de solo lectura del fixture: las usan la pantalla del organizador y la página pública.

export const nombreRonda = {
  DIECISEISAVOS: 'Dieciseisavos',
  OCTAVOS: 'Octavos',
  CUARTOS: 'Cuartos',
  SEMIFINAL: 'Semifinal',
  FINAL: 'Final',
};

export function Lugar({
  pareja,
  origen,
}: {
  pareja: ParejaPublica | null;
  origen?: string | null;
}) {
  return pareja ? <>{nombrePareja(pareja)}</> : <i>{origen ?? 'Por definir'}</i>;
}

/** Sets del partido y, si no fue normal, cómo terminó; nada si todavía no hay resultado. */
export function SetsPartido({ partido }: { partido: Partido }) {
  if (partido.sets.length === 0) return null;
  return (
    <p>
      {partido.sets.map((s) => `${s.games1}-${s.games2}`).join(' ')}
      {comoTermino(partido.resultado)}
    </p>
  );
}

export const textoHorario = (p: Pick<Partido, 'inicio' | 'cancha' | 'complejo'>) =>
  p.inicio && p.cancha
    ? `${mostrarFecha(p.inicio)} · ${p.cancha}${p.complejo ? `, ${p.complejo}` : ''}`
    : 'Sin horario';

/** Posiciones de una zona como planilla: rótulos con línea de tinta, posición grande y corte de los que pasan. */
export function TablaPosiciones({
  posiciones,
  claseEncabezado = 'text-tinta-2',
}: {
  posiciones: Posicion[];
  claseEncabezado?: string;
}) {
  const hayClasificados = posiciones.some((p) => p.clasifica === true);
  return (
    <>
      <table className="mt-3 w-full table-fixed text-aclaracion">
        <thead>
          <tr className={`rotulo border-b-2 border-tinta text-left ${claseEncabezado}`}>
            <th scope="col" className="w-9 pb-1.5 font-semibold">
              #
            </th>
            <th scope="col" className="pb-1.5 font-semibold">
              Pareja
            </th>
            <th scope="col" className="w-10 pb-1.5 text-center font-semibold">
              Pts
            </th>
            <th scope="col" className="w-10 pb-1.5 text-center font-semibold">
              DS
            </th>
            <th scope="col" className="w-10 pb-1.5 text-center font-semibold">
              DG
            </th>
          </tr>
        </thead>
        <tbody>
          {posiciones.map((p, i) => {
            // La línea punteada marca el corte: después de la última pareja que pasa a la llave.
            const corte = p.clasifica === true && posiciones[i + 1]?.clasifica === false;
            return (
              <tr
                key={p.pareja.id}
                className={`align-middle ${corte ? 'border-b-2 border-dashed border-azul' : 'border-b border-regla'}`}
              >
                <td
                  className={`cifra py-2 text-[1.5rem] leading-none font-extrabold ${p.clasifica ? 'text-azul' : ''}`}
                >
                  {p.puesto}
                  {p.clasifica && <span className="sr-only"> (pasa a la llave)</span>}
                </td>
                <td className="py-2 pr-2 text-comun font-semibold break-words">
                  {nombrePareja(p.pareja)}
                </td>
                <td className="cifra py-2 text-center text-resultado font-extrabold">{p.puntos}</td>
                <td className="cifra py-2 text-center text-tinta-2">{p.diferenciaSets}</td>
                <td className="cifra py-2 text-center text-tinta-2">{p.diferenciaGames}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {hayClasificados && (
        <p className="mt-2 text-aclaracion text-tinta-2">
          Pasan a la llave las parejas con la posición en azul, sobre la línea punteada.
        </p>
      )}
    </>
  );
}

/** Aviso amarillo del servidor (por ejemplo, partidos superpuestos): el cambio se guardó igual. */
export function Avisos({ avisos }: { avisos: Aviso[] }) {
  return avisos.map((a, i) => (
    <div
      key={`${a.codigo}${i}`}
      role="alert"
      className="mt-3 rounded-md border-2 border-tinta bg-pelota p-3 text-tinta"
    >
      <p className="font-bold">Atención</p>
      <p>{a.mensaje}</p>
      <p className="mt-1 text-aclaracion">Se guardó igual: podés seguir.</p>
    </div>
  ));
}

const ZONA = 'America/Argentina/Buenos_Aires';

/** "Sáb 10" para el día de un partido y "19:00" para la hora (hora de Argentina). */
export const diaCorto = (iso: string) => {
  const d = new Date(iso);
  const dia = new Intl.DateTimeFormat('es-AR', { weekday: 'short', timeZone: ZONA })
    .format(d)
    .replace(/[.,]/g, '');
  const num = new Intl.DateTimeFormat('es-AR', { day: '2-digit', timeZone: ZONA }).format(d);
  return `${dia} ${num}`;
};
export const horaCorta = (iso: string) => mostrarFecha(iso).slice(-5);

import { mostrarFecha } from '../torneos/etiquetas';
import type { Posicion } from '@padelpro/shared';
import type { ParejaPublica, Partido } from './api';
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

/** Posiciones de una zona. `claseEncabezado` da el color de los títulos según el fondo. */
export function TablaPosiciones({
  posiciones,
  claseEncabezado = 'text-secundario',
}: {
  posiciones: Posicion[];
  claseEncabezado?: string;
}) {
  return (
    <table className="mt-2 w-full table-fixed text-aclaracion">
      <thead>
        <tr className={`text-left ${claseEncabezado}`}>
          <th className="w-7">#</th>
          <th>Pareja</th>
          <th className="w-10">Pts</th>
          <th className="w-10">DS</th>
          <th className="w-10">DG</th>
        </tr>
      </thead>
      <tbody>
        {posiciones.map((p) => (
          <tr key={p.pareja.id} className="border-t border-linea align-top">
            <td className="py-1">{p.puesto}</td>
            <td className="break-words py-1">{nombrePareja(p.pareja)}</td>
            <td className="py-1">{p.puntos}</td>
            <td className="py-1">{p.diferenciaSets}</td>
            <td className="py-1">{p.diferenciaGames}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

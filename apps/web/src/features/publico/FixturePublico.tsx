import type { ReactNode } from 'react';
import { rondasLlave } from '@padelpro/shared';
import type { Fixture, Partido, Posicion } from '@padelpro/shared';
import { Marcador } from '../../components/Marcador';
import { comoTermino, nombrePareja } from '../fixture/Resultado';
import { nombreRonda, textoHorario } from '../fixture/Vista';
import { mostrarFecha } from '../torneos/etiquetas';

const ZONA_HORARIA = 'America/Argentina/Buenos_Aires';
const diaCorto = (iso: string) =>
  new Intl.DateTimeFormat('es-AR', { weekday: 'short', day: '2-digit', timeZone: ZONA_HORARIA })
    .format(new Date(iso))
    .replace('.', '');

const lugar = (pareja: Partido['pareja1'], origen: string | null) =>
  pareja ? nombrePareja(pareja) : (origen ?? 'Por definir');

/** Un partido como marcador: con resultado, los sets; sin jugar, el horario grande. */
function PartidoPublico({
  partido,
  variosComplejos,
}: {
  partido: Partido;
  variosComplejos: boolean;
}) {
  const parejaA = lugar(partido.pareja1, partido.origen1);
  const parejaB = lugar(partido.pareja2, partido.origen2);
  const numero = `Partido ${partido.numero}`;

  if (partido.resultado !== null) {
    const sets = partido.sets.map((s) => `${s.games1}-${s.games2}`).join(' ');
    const como =
      partido.resultado === 'WO' ? 'W.O.' : partido.resultado === 'ABANDONO' ? 'Abandono' : null;
    return (
      <>
        <Marcador
          parejaA={parejaA}
          parejaB={parejaB}
          titulo={
            <>
              {numero}
              {como && <span className="font-normal text-tinta-2">{` · ${como}`}</span>}
            </>
          }
          detalle={textoHorario(partido)}
          resultado={{
            ganador: partido.ganador === 2 ? 'b' : 'a',
            puntosA: partido.sets.map((s) => s.games1),
            puntosB: partido.sets.map((s) => s.games2),
          }}
        />
        {/* Los sets en una sola frase, para quien lee con lector de pantalla. */}
        <p className="sr-only">
          {sets}
          {comoTermino(partido.resultado)}
        </p>
      </>
    );
  }

  const programa =
    partido.inicio && partido.cancha
      ? {
          dia: diaCorto(partido.inicio),
          hora: mostrarFecha(partido.inicio).slice(-5),
          cancha: partido.cancha,
          complejo: variosComplejos ? (partido.complejo ?? undefined) : undefined,
        }
      : { dia: 'Sin horario', hora: '--:--', cancha: 'Cancha a definir' };
  return <Marcador parejaA={parejaA} parejaB={parejaB} titulo={numero} programa={programa} />;
}

const rotulos = 'rotulo border-b-[1.5px] border-tinta pb-1.5 text-left font-bold text-tinta-2';

/** Posiciones de la zona como planilla: la posición grande, las que clasifican en azul y una línea de corte punteada. */
function TablaZona({ letra, posiciones }: { letra: string; posiciones: Posicion[] }) {
  return (
    <table className="w-full table-fixed text-aclaracion">
      <caption className="sr-only">Posiciones de la zona {letra}</caption>
      <thead>
        <tr>
          <th className={`${rotulos} w-8`}>#</th>
          <th className={rotulos}>Pareja</th>
          <th className={`${rotulos} w-10`}>Pts</th>
          <th className={`${rotulos} w-10`}>DS</th>
          <th className={`${rotulos} w-10`}>DG</th>
        </tr>
      </thead>
      <tbody>
        {posiciones.map((p, i) => {
          const corte = p.clasifica === true && posiciones[i + 1]?.clasifica !== true;
          const borde = corte ? 'border-b-2 border-dashed border-azul' : 'border-b border-regla-2';
          return (
            <tr key={p.pareja.id} className="align-middle">
              <td
                className={`cifra py-2 text-[1.35rem] font-extrabold leading-none ${borde} ${p.clasifica ? 'text-azul' : 'text-tinta-2'}`}
              >
                {p.puesto}
              </td>
              <td className={`break-words py-2 pr-2 ${borde} ${p.clasifica ? 'font-bold' : ''}`}>
                {nombrePareja(p.pareja)}
                {p.clasifica === true && <span className="sr-only"> (clasifica)</span>}
              </td>
              <td className={`cifra py-2 text-base font-bold ${borde}`}>{p.puntos}</td>
              <td className={`cifra py-2 text-tinta-2 ${borde}`}>{p.diferenciaSets}</td>
              <td className={`cifra py-2 text-tinta-2 ${borde}`}>{p.diferenciaGames}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

const Tarjeta = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <section className="rounded-lg border border-regla bg-hoja p-4">
    <h3 className="titular mb-3 text-[1.6rem]">{titulo}</h3>
    {children}
  </section>
);

/** Los partidos de una zona, plegados de entrada para que la página no sea eterna. */
function PartidosDeZona({ letra, children }: { letra: string; children: ReactNode[] }) {
  const cantidad = children.length;
  return (
    <details className="group mt-4 border-t border-regla-2">
      <summary className="rotulo flex min-h-11 cursor-pointer list-none items-center gap-3 rounded-md font-bold text-tinta marker:content-none [&::-webkit-details-marker]:hidden">
        <span>Partidos de la zona {letra}</span>
        <span className="ml-auto font-normal text-tinta-2">
          {cantidad} {cantidad === 1 ? 'partido' : 'partidos'}
        </span>
        <svg
          aria-hidden="true"
          viewBox="0 0 12 8"
          className="h-2 w-3 shrink-0 transition-transform duration-150 group-open:rotate-180"
        >
          <path d="M1 1.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      </summary>
      <ul className="mt-2 grid gap-2.5">{children}</ul>
    </details>
  );
}

/** Zonas con posiciones y partidos, y la llave por ronda; las zonas van en columnas cuando hay lugar. */
export function FixturePublico({ fixture }: { fixture: Fixture }) {
  const llave = fixture.partidos.filter((p) => p.zona === null);
  const variosComplejos = new Set(fixture.partidos.map((p) => p.complejo).filter(Boolean)).size > 1;
  const partido = (p: Partido) => (
    <li key={p.id}>
      <PartidoPublico partido={p} variosComplejos={variosComplejos} />
    </li>
  );
  return (
    <section aria-labelledby="titulo-fixture" className="mt-10 border-t-[1.5px] border-tinta pt-5">
      <h2 id="titulo-fixture" className="titular text-[2rem]">
        Zonas y llave
      </h2>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {fixture.zonas.map((z) => (
          <Tarjeta key={z.letra} titulo={`Zona ${z.letra}`}>
            <TablaZona letra={z.letra} posiciones={z.posiciones} />
            <PartidosDeZona letra={z.letra}>
              {fixture.partidos.filter((p) => p.zona === z.letra).map(partido)}
            </PartidosDeZona>
          </Tarjeta>
        ))}
      </div>
      <div className="mt-4 grid gap-4">
        {rondasLlave.map((ronda) => {
          const partidos = llave.filter((p) => p.ronda === ronda);
          return (
            partidos.length > 0 && (
              <Tarjeta key={ronda} titulo={nombreRonda[ronda]}>
                <ul className="grid gap-2.5 md:grid-cols-2 lg:grid-cols-3">
                  {partidos.map(partido)}
                </ul>
              </Tarjeta>
            )
          );
        })}
      </div>
    </section>
  );
}

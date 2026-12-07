import type { ReactNode } from 'react';
import { rondasLlave } from '@padelpro/shared';
import type { Fixture, Partido } from '@padelpro/shared';
import { Lugar, nombreRonda, SetsPartido, TablaPosiciones, textoHorario } from '../fixture/Vista';

function PartidoPublico({ partido }: { partido: Partido }) {
  return (
    <li className="border-t border-linea py-3 first:border-t-0">
      <p className="text-aclaracion">Partido {partido.numero}</p>
      <p className="break-words font-bold">
        <Lugar pareja={partido.pareja1} origen={partido.origen1} /> vs{' '}
        <Lugar pareja={partido.pareja2} origen={partido.origen2} />
      </p>
      <SetsPartido partido={partido} />
      <p className="break-words">{textoHorario(partido)}</p>
    </li>
  );
}

const Tarjeta = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <section className="mt-5 rounded-lg border border-linea p-4">
    <h3 className="text-subtitulo">{titulo}</h3>
    {children}
  </section>
);

/** Zonas con posiciones y partidos, y la llave por ronda, en una lista vertical que entra en 360 px. */
export function FixturePublico({ fixture }: { fixture: Fixture }) {
  const llave = fixture.partidos.filter((p) => p.zona === null);
  return (
    <section aria-labelledby="titulo-fixture" className="mt-8">
      <h2 id="titulo-fixture" className="text-subtitulo">
        Zonas y llave
      </h2>
      {fixture.zonas.map((z) => (
        <Tarjeta key={z.letra} titulo={`Zona ${z.letra}`}>
          <TablaPosiciones posiciones={z.posiciones} claseEncabezado="" />
          <ul className="mt-2">
            {fixture.partidos
              .filter((p) => p.zona === z.letra)
              .map((p) => (
                <PartidoPublico key={p.id} partido={p} />
              ))}
          </ul>
        </Tarjeta>
      ))}
      {rondasLlave.map((ronda) => {
        const partidos = llave.filter((p) => p.ronda === ronda);
        return (
          partidos.length > 0 && (
            <Tarjeta key={ronda} titulo={nombreRonda[ronda]}>
              <ul>
                {partidos.map((p) => (
                  <PartidoPublico key={p.id} partido={p} />
                ))}
              </ul>
            </Tarjeta>
          )
        );
      })}
    </section>
  );
}

import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { TorneoPublico } from '@padelpro/shared';
import { PaletaYPelota } from '../../components/PaletaYPelota';
import { nombreCategoria } from '../circuitos/Panel';
import { mostrarFecha, nombreEstado, nombreTipo } from '../torneos/etiquetas';
import { Titulo } from '../../components/Titulo';
import { ConTorneo } from './ConTorneo';
import { FixturePublico } from './FixturePublico';

const Dato = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <div>
    <dt className="text-aclaracion text-linea">{titulo}</dt>
    <dd>{children}</dd>
  </div>
);

function Datos({ t }: { t: TorneoPublico }) {
  return (
    <dl className="mt-4 grid gap-3">
      <Dato titulo="Circuito y categoría">
        {t.circuito.nombre}, {nombreCategoria(t.circuito)}
      </Dato>
      <Dato titulo="Tipo">{nombreTipo[t.tipo]}</Dato>
      <Dato titulo="Sede">
        {t.complejo.nombre}, {t.complejo.direccion}
      </Dato>
      {t.otrosComplejos.length > 0 && (
        <Dato titulo="También se juega en">
          <ul>
            {t.otrosComplejos.map((c) => (
              <li key={`${c.nombre}${c.direccion}`}>
                {c.nombre}, {c.direccion}
              </li>
            ))}
          </ul>
        </Dato>
      )}
      <Dato titulo="Jornadas">
        <ul>
          {t.jornadas.map((j) => (
            <li key={j.inicio}>
              {mostrarFecha(j.inicio)} a {mostrarFecha(j.fin).slice(-5)}
            </li>
          ))}
        </ul>
      </Dato>
      <Dato titulo="Cierre de la inscripción">{mostrarFecha(t.inscripcionCierraEn)}</Dato>
      <Dato titulo="Cupo">
        {t.parejasConfirmadas} confirmadas de {t.cupoParejas} parejas
      </Dato>
    </dl>
  );
}

export function Portada() {
  return (
    <ConTorneo>
      {(t, codigo) => {
        const abierta = t.estado === 'INSCRIPCION_ABIERTA';
        const lugares = t.cupoParejas - t.parejasConfirmadas;
        return (
          <main className="min-h-screen bg-verde-oscuro text-blanco">
            <Titulo texto={t.nombre} />
            <div className="mx-auto w-full max-w-md">
              {t.bannerId ? (
                // Completo y sin recortar: ancho total y el alto que tenga la imagen.
                <img
                  src={`/api/v1/publico/banners/${t.bannerId}`}
                  alt={`Banner del torneo ${t.nombre}`}
                  className="block h-auto w-full object-contain"
                />
              ) : (
                <PaletaYPelota />
              )}
              <div className="px-5 py-6">
                <h1 tabIndex={-1} className="text-titulo outline-none font-stretch-[112%]">
                  {t.nombre}
                </h1>
                <Datos t={t} />
                {abierta ? (
                  <>
                    <p className="mt-4 font-bold text-fluo">
                      {lugares > 0
                        ? `Quedan ${lugares} ${lugares === 1 ? 'lugar' : 'lugares'}`
                        : 'El cupo está completo: si se anotan, quedan en lista de espera.'}
                    </p>
                    <Link
                      to={`/t/${codigo}/inscripcion`}
                      className="mt-6 flex min-h-[50px] w-full items-center justify-center rounded-lg border border-fluo bg-fluo px-4 text-boton text-negro"
                    >
                      Inscribirse
                    </Link>
                  </>
                ) : (
                  <p role="status" className="mt-6 rounded-lg border-2 border-blanco p-3">
                    <b>{nombreEstado[t.estado]}.</b> Este torneo ya no recibe inscripciones.
                  </p>
                )}
                <Link
                  to={`/c/${t.circuito.slug}`}
                  className="mt-4 flex min-h-11 items-center underline"
                >
                  Ver torneos y ranking del circuito
                </Link>
                {t.fixture && <FixturePublico fixture={t.fixture} />}
              </div>
            </div>
          </main>
        );
      }}
    </ConTorneo>
  );
}

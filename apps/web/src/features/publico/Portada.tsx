import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { TorneoPublico } from '@padelpro/shared';
import { Titulo } from '../../components/Titulo';
import { nombreCategoria } from '../circuitos/Panel';
import { mostrarFecha, nombreEstado, nombreTipo } from '../torneos/etiquetas';
import { ConTorneo } from './ConTorneo';
import { EncabezadoPublico, Entrada } from './Encabezado';
import { FixturePublico } from './FixturePublico';

const enlacePrincipal =
  'flex min-h-[52px] w-full items-center justify-center gap-2 rounded-md border-[1.5px] border-tinta bg-pelota px-4 text-boton text-tinta shadow-[0_3px_0_var(--color-tinta)] transition-[transform,box-shadow] duration-100 active:translate-y-[2px] active:shadow-[0_1px_0_var(--color-tinta)]';

/** El cupo como una fila de casilleros: uno por pareja, llenos los confirmados. Con muchos lugares, una barra. */
function Casilleros({ cupo, llenos }: { cupo: number; llenos: number }) {
  if (cupo > 24) {
    return (
      <div
        aria-hidden="true"
        className="my-3 h-5 overflow-hidden rounded-[2px] border-[1.5px] border-tinta bg-blanco"
      >
        <div
          className="h-full bg-tinta"
          style={{ width: `${Math.min(100, (llenos / cupo) * 100)}%` }}
        />
      </div>
    );
  }
  const columnas = cupo <= 16 ? cupo : Math.ceil(cupo / 2);
  return (
    <div
      aria-hidden="true"
      className="my-3 grid gap-[3px]"
      style={{ gridTemplateColumns: `repeat(${Math.max(columnas, 1)}, minmax(0, 1fr))` }}
    >
      {Array.from({ length: cupo }, (_, i) => (
        <span
          key={i}
          className={`h-[22px] rounded-[2px] border-[1.5px] border-tinta ${i < llenos ? 'bg-tinta' : 'bg-blanco'}`}
        />
      ))}
    </div>
  );
}

const Seccion = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <section>
    <h2 className="rotulo mb-2 text-tinta-2">{titulo}</h2>
    {children}
  </section>
);

function Cupo({ t, codigo }: { t: TorneoPublico; codigo: string }) {
  const abierta = t.estado === 'INSCRIPCION_ABIERTA';
  const lugares = t.cupoParejas - t.parejasConfirmadas;
  return (
    <section
      aria-labelledby="titulo-cupo"
      className="rounded-lg border border-regla bg-hoja p-4 lg:p-5"
    >
      <h2 id="titulo-cupo" className="rotulo text-tinta-2">
        Cupo
      </h2>
      <p className="mt-1 flex items-baseline justify-between gap-3">
        <span aria-hidden="true" className="cifra text-[2.1rem] font-extrabold leading-none">
          {t.parejasConfirmadas}
          <span className="text-[1.3rem] text-tinta-2"> / {t.cupoParejas}</span>
        </span>
        <span className="text-aclaracion text-tinta-2">
          {t.parejasConfirmadas} confirmadas de {t.cupoParejas} parejas
        </span>
      </p>
      <Casilleros cupo={t.cupoParejas} llenos={t.parejasConfirmadas} />
      {abierta ? (
        <>
          <p className="font-bold">
            {lugares > 0
              ? `Quedan ${lugares} ${lugares === 1 ? 'lugar' : 'lugares'}`
              : 'El cupo está completo: si se anotan, quedan en lista de espera.'}
          </p>
          <Link to={`/t/${codigo}/inscripcion`} className={`${enlacePrincipal} mt-4`}>
            Inscribirse
            <span aria-hidden="true" className="cifra text-xl leading-none">
              →
            </span>
          </Link>
        </>
      ) : (
        <p role="status" className="mt-1 rounded-md border-2 border-tinta bg-blanco p-3">
          <b>{nombreEstado[t.estado]}.</b> Este torneo ya no recibe inscripciones.
        </p>
      )}
    </section>
  );
}

function Datos({ t }: { t: TorneoPublico }) {
  const sedes = [t.complejo, ...t.otrosComplejos];
  return (
    <div className="grid gap-6 content-start">
      <Seccion titulo={sedes.length > 1 ? 'Sedes' : 'Sede'}>
        <ol className="border-t-[1.5px] border-tinta">
          {sedes.map((c, i) => (
            <li
              key={`${c.nombre}${c.direccion}`}
              className="grid grid-cols-[1.75rem_1fr] border-b border-regla py-3"
            >
              <span aria-hidden="true" className="cifra text-lg font-bold text-azul">
                {i + 1}
              </span>
              <span className="font-semibold">
                {c.nombre}, {c.direccion}
              </span>
            </li>
          ))}
        </ol>
      </Seccion>
      <Seccion titulo="Jornadas">
        <ul className="border-t-[1.5px] border-tinta">
          {t.jornadas.map((j) => (
            <li
              key={j.inicio}
              className="cifra border-b border-regla py-2.5 text-[1.1rem] font-semibold"
            >
              {mostrarFecha(j.inicio)} a {mostrarFecha(j.fin).slice(-5)}
            </li>
          ))}
        </ul>
      </Seccion>
    </div>
  );
}

export function Portada() {
  return (
    <ConTorneo>
      {(t, codigo) => {
        const sedes = [t.complejo, ...t.otrosComplejos];
        return (
          <main>
            <Titulo texto={t.nombre} />
            <EncabezadoPublico
              titulo={t.nombre}
              rotulo={
                <>
                  <span>
                    {t.circuito.nombre}, {nombreCategoria(t.circuito)}
                  </span>
                  {' · '}
                  <span>{nombreTipo[t.tipo]}</span>
                </>
              }
              banner={
                t.bannerId ? (
                  // Completo y sin recortar: ancho total y el alto que tenga la imagen.
                  <img
                    src={`/api/v1/publico/banners/${t.bannerId}`}
                    alt={`Banner del torneo ${t.nombre}`}
                    className="block h-auto w-full object-contain"
                  />
                ) : undefined
              }
            >
              <Entrada
                datos={[
                  {
                    valor: mostrarFecha(t.inscripcionCierraEn),
                    etiqueta: 'Cierre de la inscripción',
                  },
                  {
                    valor: sedes.length === 1 ? '1 sede' : `${sedes.length} sedes`,
                    etiqueta: sedes.map((c) => c.nombre).join(' y '),
                  },
                ]}
              />
            </EncabezadoPublico>
            <div className="mx-auto w-full max-w-5xl px-5 py-6 lg:px-8 lg:py-8">
              <div className="grid gap-6 lg:grid-cols-[1fr_24rem] lg:items-start lg:gap-12">
                <div className="grid gap-4 lg:order-last">
                  <Cupo t={t} codigo={codigo} />
                  <Link
                    to={`/c/${t.circuito.slug}`}
                    className="flex min-h-12 items-center justify-between gap-2 rounded-md border-[1.5px] border-tinta px-4 font-semibold hover:bg-hoja"
                  >
                    Ver torneos y ranking del circuito
                    <span aria-hidden="true" className="cifra text-xl leading-none">
                      →
                    </span>
                  </Link>
                </div>
                <Datos t={t} />
              </div>
              {t.fixture && <FixturePublico fixture={t.fixture} />}
            </div>
          </main>
        );
      }}
    </ConTorneo>
  );
}

import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { ReactNode } from 'react';
import type { InscripcionRespuesta, TorneoPublico } from '@padelpro/shared';
import type { ErrorApi } from '../../api/cliente';
import { Boton } from '../../components/Boton';
import { Titulo } from '../../components/Titulo';
import { AvisoError, Enlace } from '../cuentas/formulario';
import { aErrorApi, inscribirPareja } from './api';
import { ConTorneo } from './ConTorneo';
import { EncabezadoPublico } from './Encabezado';
import { Jugador } from './Jugador';
import type { JugadorListo, Problema } from './Jugador';

function Marco({ torneo, children }: { torneo: TorneoPublico; children: ReactNode }) {
  return (
    <main>
      <Titulo texto={`Inscripción · ${torneo.nombre}`} />
      <EncabezadoPublico titulo="Inscripción" rotulo={torneo.nombre} ancho="angosto" />
      <div className="mx-auto grid w-full max-w-xl gap-5 px-4 py-6 lg:px-8 lg:py-8">{children}</div>
    </main>
  );
}

// Los details del contrato apuntan a jugadores.N.dni o jugadores.N (N desde 0): se muestran en ese jugador.
const problemaDe = (error: ErrorApi | null, n: 0 | 1): Problema | undefined => {
  const d = error?.details.find(
    (d) => d.field === `jugadores.${n}.dni` || d.field === `jugadores.${n}`,
  );
  return d && error ? { codigo: error.code, mensaje: d.message } : undefined;
};

function Formulario({ torneo, codigo }: { torneo: TorneoPublico; codigo: string }) {
  const cliente = useQueryClient();
  const [jugadores, setJugadores] = useState<[JugadorListo | null, JugadorListo | null]>([
    null,
    null,
  ]);
  const [error, setError] = useState<ErrorApi | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [resultado, setResultado] = useState<InscripcionRespuesta | null>(null);

  const cupoLleno = torneo.parejasConfirmadas >= torneo.cupoParejas;
  const [uno, dos] = jugadores;
  const problemas = [problemaDe(error, 0), problemaDe(error, 1)];
  // Un error sin jugador señalado (reglas de la pareja, cerrada, 429) va arriba, en general.
  const general = error && !problemas.some(Boolean) ? error : null;

  const poner = (n: 0 | 1, jugador: JugadorListo | null) => {
    setError(null);
    setJugadores((actual) => (n === 0 ? [jugador, actual[1]] : [actual[0], jugador]));
  };

  const inscribirse = async () => {
    if (!uno || !dos) return;
    setError(null);
    setEnviando(true);
    try {
      setResultado(await inscribirPareja(codigo, { jugadores: [uno.datos, dos.datos] }));
    } catch (e) {
      const falla = aErrorApi(e);
      setError(falla);
      // Si el torneo se cerró mientras completaban, la portada tiene que enterarse.
      if (falla.code === 'INSCRIPCION_CERRADA') {
        void cliente.invalidateQueries({ queryKey: ['publico', codigo] });
      }
    } finally {
      setEnviando(false);
    }
  };

  if (resultado) {
    return (
      <Marco torneo={torneo}>
        <section
          aria-labelledby="anotados"
          tabIndex={-1}
          ref={(el) => el?.focus()}
          className="rounded-lg border border-regla bg-hoja p-5 outline-none"
        >
          <h2 id="anotados" className="titular text-[1.9rem]">
            Tu pareja quedó anotada
          </h2>
          <p className="mt-2">El organizador los va a contactar para confirmar.</p>
          {resultado.listaDeEspera && (
            <p className="mt-3 rounded-md border-2 border-tinta bg-blanco p-3">
              <b>Quedaron en lista de espera:</b> el cupo ya estaba completo. El organizador los
              confirma si se libera un lugar.
            </p>
          )}
        </section>
        <Enlace to={`/t/${codigo}`}>Volver al torneo</Enlace>
      </Marco>
    );
  }

  return (
    <Marco torneo={torneo}>
      <AvisoError error={general} />
      {[0, 1].map((i) => {
        const n = i as 0 | 1;
        return (
          <Jugador
            key={n}
            n={n === 0 ? 1 : 2}
            codigo={codigo}
            listo={jugadores[n]}
            problema={problemas[n]}
            alListo={(j) => poner(n, j)}
            alCambiar={() => poner(n, null)}
          />
        );
      })}
      {cupoLleno && (
        <p className="rounded-md border-2 border-tinta bg-blanco p-3">
          <b>El cupo está completo.</b> Si se inscriben, la pareja queda en lista de espera.
        </p>
      )}
      <div>
        <p className="text-aclaracion text-tinta-2">
          Usamos tus datos para organizar el torneo. Solo se publican tu nombre y apellido.
        </p>
        <Boton
          className="mt-3"
          disabled={!uno || !dos}
          enviando={enviando}
          onClick={() => void inscribirse()}
        >
          Inscribirse
        </Boton>
        {(!uno || !dos) && (
          <p className="mt-2 text-aclaracion text-tinta-2">
            Se habilita cuando los dos jugadores estén cargados.
          </p>
        )}
      </div>
    </Marco>
  );
}

export function Inscripcion() {
  return (
    <ConTorneo>
      {(torneo, codigo) =>
        torneo.estado === 'INSCRIPCION_ABIERTA' ? (
          <Formulario torneo={torneo} codigo={codigo} />
        ) : (
          <Marco torneo={torneo}>
            <p role="status" className="rounded-md border-2 border-tinta bg-blanco p-3">
              <b>La inscripción está cerrada.</b> Este torneo ya no recibe inscripciones.
            </p>
            <Enlace to={`/t/${codigo}`}>Volver al torneo</Enlace>
          </Marco>
        )
      }
    </ConTorneo>
  );
}

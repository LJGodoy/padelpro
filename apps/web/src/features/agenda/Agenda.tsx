import { aIsoArgentina } from '@padelpro/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Campo, claseCampo } from '../../components/Campo';
import { Carga } from '../../components/Carga';
import { listarComplejos } from '../circuitos/api';
import { CargarResultado, comoTermino, nombrePareja } from '../fixture/Resultado';
import { Avisos } from '../fixture/Vista';
import type { Aviso, Fixture } from '../fixture/api';
import { Enlace, Pantalla } from '../cuentas/formulario';
import { mostrarFecha } from '../torneos/etiquetas';
import { verAgenda } from './api';
import type { PartidoAgenda } from './api';

const hoy = () => aIsoArgentina(new Date()).slice(0, 10);

const hora = (iso: string | null) => (iso ? mostrarFecha(iso).slice(-5) : 'Sin horario');
const porHorario = (a: PartidoAgenda, b: PartidoAgenda) =>
  (a.partido.inicio ?? '').localeCompare(b.partido.inicio ?? '') ||
  (a.partido.cancha ?? '').localeCompare(b.partido.cancha ?? '');

/** Una cancha en un horario: las parejas, el torneo y, si hay, el resultado y la carga. */
function Fila({
  item,
  alGuardar,
}: {
  item: PartidoAgenda;
  alGuardar: (f: Fixture, torneoId: string) => void;
}) {
  const { torneo, partido: p } = item;
  const lugar = (pareja: typeof p.pareja1, origen: string | null) =>
    pareja ? nombrePareja(pareja) : <i>{origen ?? 'Por definir'}</i>;
  return (
    <div className="grid gap-x-3 gap-y-1 px-3 py-2.5 sm:grid-cols-[7.5rem_minmax(0,1fr)_auto] sm:items-center">
      <p className="rotulo text-tinta-2">{p.cancha ?? 'Sin cancha'}</p>
      <div className="min-w-0">
        <p className="font-bold break-words">
          {lugar(p.pareja1, p.origen1)} vs {lugar(p.pareja2, p.origen2)}
        </p>
        <p className="text-aclaracion text-tinta-2">
          {torneo.nombre} · Partido {p.numero}
        </p>
        {p.sets.length > 0 && (
          <p className="cifra text-resultado font-bold">
            {p.sets.map((s) => `${s.games1}-${s.games2}`).join(' ')}
            {comoTermino(p.resultado)}
          </p>
        )}
      </div>
      {torneo.estado === 'EN_JUEGO' && p.pareja1 && p.pareja2 && (
        <div className="mt-1 flex sm:mt-0">
          <CargarResultado
            aspecto="compacto"
            partido={p}
            alGuardar={(f) => alGuardar(f, torneo.id)}
          />
        </div>
      )}
    </div>
  );
}

/** Los partidos con la misma hora, juntos: la hora a la izquierda y una fila por cancha. */
function agruparPorHora(items: PartidoAgenda[]) {
  const grupos: { hora: string; items: PartidoAgenda[] }[] = [];
  for (const i of [...items].sort(porHorario)) {
    const h = hora(i.partido.inicio);
    const ultimo = grupos[grupos.length - 1];
    if (ultimo?.hora === h) ultimo.items.push(i);
    else grupos.push({ hora: h, items: [i] });
  }
  return grupos;
}

/** /agenda: partidos de un complejo en un día, de todos los torneos, con carga de resultados (RF-38). */
export function Agenda() {
  const cliente = useQueryClient();
  const complejos = useQuery({ queryKey: ['complejos'], queryFn: listarComplejos });
  const [elegido, setElegido] = useState('');
  const [fecha, setFecha] = useState(hoy);
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  // Con un solo complejo no hay nada que elegir.
  const complejoId = elegido || (complejos.data?.length === 1 ? complejos.data[0]!.id : '');
  const agenda = useQuery({
    queryKey: ['agenda', complejoId, fecha],
    queryFn: () => verAgenda(complejoId, fecha),
    enabled: !!complejoId && !!fecha,
  });
  const guardado = (f: Fixture, torneoId: string) => {
    setAvisos(f.avisos);
    void cliente.invalidateQueries({ queryKey: ['agenda'] });
    void cliente.invalidateQueries({ queryKey: ['fixture', torneoId] });
  };
  return (
    <Pantalla titulo="Agenda" ancho="ancho">
      <Carga
        consulta={complejos}
        vacio={
          <>
            Todavía no cargaste complejos. <Enlace to="/complejos">Cargá el primero</Enlace>
          </>
        }
      >
        {(lista) => (
          <div className="grid max-w-2xl gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-aclaracion font-semibold">Complejo</span>
              <select
                className={claseCampo()}
                value={complejoId}
                onChange={(e) => setElegido(e.target.value)}
              >
                <option value="">Elegí un complejo</option>
                {lista.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </label>
            <Campo
              etiqueta="Día"
              type="date"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
            />
          </div>
        )}
      </Carga>
      <Avisos avisos={avisos} />
      {complejoId && fecha ? (
        <div className="mt-5">
          <Carga consulta={agenda} vacio="No hay partidos ese día en este complejo.">
            {(items) => (
              <>
                <p className="rotulo mb-2 text-tinta-2">
                  {items.length} {items.length === 1 ? 'partido' : 'partidos'}
                </p>
                <ul className="overflow-hidden rounded-lg border border-regla bg-hoja">
                  {agruparPorHora(items).map((g) => (
                    <li
                      key={g.hora}
                      className="grid grid-cols-[4.5rem_minmax(0,1fr)] border-t border-regla first:border-t-0 sm:grid-cols-[6rem_minmax(0,1fr)]"
                    >
                      <p
                        className={`border-r border-regla-2 px-1.5 py-3 text-center leading-none ${g.hora === 'Sin horario' ? 'rotulo' : 'cifra text-[1.75rem] font-extrabold'}`}
                      >
                        {g.hora}
                      </p>
                      <div className="divide-y divide-dashed divide-regla">
                        {g.items.map((i) => (
                          <Fila key={i.partido.id} item={i} alGuardar={guardado} />
                        ))}
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Carga>
        </div>
      ) : (
        !complejos.isPending &&
        !complejos.isError &&
        (complejos.data?.length ?? 0) > 0 && (
          <p className="mt-5 rounded-lg border-[1.5px] border-dashed border-regla p-6 text-center text-tinta-2">
            Elegí un complejo y un día para ver los partidos.
          </p>
        )
      )}
    </Pantalla>
  );
}

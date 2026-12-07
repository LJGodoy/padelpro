import { aIsoArgentina } from '@padelpro/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Campo } from '../../components/Campo';
import { Carga } from '../../components/Carga';
import { listarComplejos } from '../circuitos/api';

import { CargarResultado, comoTermino, nombrePareja } from '../fixture/Resultado';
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
    <li className="border-t border-linea py-3 first:border-t-0">
      <p className="font-bold">
        {hora(p.inicio)} · {p.cancha ?? 'Sin cancha'}
      </p>
      <p className="text-aclaracion text-secundario">
        {torneo.nombre} · Partido {p.numero}
      </p>
      <p className="break-words font-bold">
        {lugar(p.pareja1, p.origen1)} vs {lugar(p.pareja2, p.origen2)}
      </p>
      {p.sets.length > 0 && (
        <p>
          {p.sets.map((s) => `${s.games1}-${s.games2}`).join(' ')}
          {comoTermino(p.resultado)}
        </p>
      )}
      {torneo.estado === 'EN_JUEGO' && p.pareja1 && p.pareja2 && (
        <CargarResultado partido={p} alGuardar={(f) => alGuardar(f, torneo.id)} />
      )}
    </li>
  );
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
    <Pantalla titulo="Agenda">
      <nav className="mb-3 grid justify-items-start">
        <Enlace to="/panel">Volver al panel</Enlace>
      </nav>
      <Carga consulta={complejos} vacio="Todavía no cargaste complejos.">
        {(lista) => (
          <div className="grid gap-3">
            <label className="block">
              <span className="mb-1.5 block">Complejo</span>
              <select
                className="min-h-[50px] w-full rounded-lg border border-borde bg-blanco px-3 text-comun"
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
      {avisos.map((a, i) => (
        <div
          key={`${a.codigo}${i}`}
          role="alert"
          className="mt-3 rounded-lg border-2 border-negro bg-fluo p-3 text-negro"
        >
          <p className="font-bold">Atención</p>
          <p>{a.mensaje}</p>
          <p className="mt-1 text-aclaracion">Se guardó igual: podés seguir.</p>
        </div>
      ))}
      {complejoId && fecha && (
        <div className="mt-4">
          <Carga consulta={agenda} vacio="No hay partidos ese día en este complejo.">
            {(items) => (
              <ul className="rounded-lg border border-linea px-4">
                {[...items].sort(porHorario).map((i) => (
                  <Fila key={i.partido.id} item={i} alGuardar={guardado} />
                ))}
              </ul>
            )}
          </Carga>
        </div>
      )}
    </Pantalla>
  );
}

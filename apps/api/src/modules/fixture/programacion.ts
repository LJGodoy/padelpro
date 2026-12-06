import { aIsoArgentina, type Aviso, type EstadoPareja, type EstadoTorneo } from '@padelpro/shared';
import { ErrorApi } from '../../common/error-api';
import { azarCon } from '../../reglas/azar';
import { programarHorarios, type DatosHorarios, type PartidoFijo } from '../../reglas/horarios';
import { grupoQueSeProgramaJunto } from '../../reglas/turnos';
import { armarZonas } from '../../reglas/zonas';
import { filasDelFixture, paraHorarios, type FixtureNuevo, type PartidoFila } from './armado';

// Lo que lee el repositorio de cada torneo del dueño, con todos bloqueados.
export interface TorneoLeido {
  id: string;
  nombre: string;
  estado: EstadoTorneo; // efectivo (ADR-06)
  circuitoId: string;
  tipo: string;
  complejoId: string;
  canchas: { id: string; complejoId: string }[];
  jornadas: { inicio: Date; fin: Date }[];
  parejas: { id: string; estado: EstadoPareja; zonaId: string | null; jugadorIds: string[] }[];
  zonas: { id: string; letra: string }[];
  partidos: (PartidoFila & { canchaId: string | null; inicio: Date | null })[];
}

export interface PuntosRanking {
  circuitoId: string;
  tipo: string;
  anio: number;
  jugadorId: string;
  puntos: number;
}

export interface Plan {
  nuevos: (FixtureNuevo & { torneoId: string })[];
  horarios: { id: string; canchaId: string | null; inicio: Date | null }[];
  avisos: Aviso[];
  torneosAfectados: { id: string; nombre: string }[];
}

const detalle = (t: TorneoLeido, message: string) => ({ field: t.id, message });

// SDD 4.6 (torneos que se programan juntos): los que están en borrador, finalizados o cancelados
// no cuentan.
export const cuentanParaElGrupo: readonly EstadoTorneo[] = [
  'INSCRIPCION_ABIERTA',
  'INSCRIPCION_CERRADA',
  'EN_JUEGO',
];

// CU-12 y SDD 4.6. Sortea las zonas del torneo pedido y las de los que no tienen, arma sus llaves
// vacías y recalcula los horarios de todo el grupo. Los partidos de torneos en juego o de afuera
// del grupo quedan fijos.
export function planificar(
  torneoId: string,
  torneos: readonly TorneoLeido[],
  ranking: readonly PuntosRanking[],
  semilla: number,
  nuevoId?: () => string,
): Plan {
  const pedido = torneos.find((t) => t.id === torneoId);
  if (!pedido) throw new ErrorApi('NO_ENCONTRADO', 'No encontramos ese torneo.');
  if (pedido.estado !== 'INSCRIPCION_ABIERTA' && pedido.estado !== 'INSCRIPCION_CERRADA') {
    throw new ErrorApi(
      'ESTADO_INVALIDO',
      'El fixture se arma con la inscripción cerrada, antes de empezar.',
    );
  }
  const grupo = grupoQueSeProgramaJunto(
    torneoId,
    torneos
      .filter((t) => cuentanParaElGrupo.includes(t.estado))
      .map((t) => ({ ...t, canchaIds: t.canchas.map((c) => c.id) })),
  );
  const abiertos = grupo.filter((t) => t.estado === 'INSCRIPCION_ABIERTA');
  if (abiertos.length > 0) {
    throw new ErrorApi(
      'INSCRIPCIONES_ABIERTAS',
      'Antes de armar el fixture hay que cerrar la inscripción de los torneos que comparten canchas.',
      abiertos.map((t) => detalle(t, `Cerrá la inscripción de ${t.nombre}.`)),
    );
  }
  const programables = grupo.filter((t) => t.estado === 'INSCRIPCION_CERRADA');
  const aArmar = programables.filter((t) => t.id === torneoId || t.zonas.length === 0);
  const confirmadas = (t: TorneoLeido) => t.parejas.filter((p) => p.estado === 'CONFIRMADA');
  const faltan = aArmar.filter((t) => confirmadas(t).length < 3);
  if (faltan.length > 0) {
    throw new ErrorApi(
      'FALTAN_PAREJAS',
      'Hacen falta al menos 3 parejas confirmadas para armar el fixture.',
      faltan.map((t) =>
        detalle(t, `${t.nombre} tiene ${confirmadas(t).length} parejas confirmadas.`),
      ),
    );
  }

  // SDD 4.2: puntos del ranking del circuito, del tipo del torneo y del año de su último día.
  const azar = azarCon(semilla);
  const nuevos = aArmar.map((t) => {
    const ultimo = t.jornadas.reduce((a, j) => (j.inicio > a ? j.inicio : a), new Date(0));
    const anio = Number(aIsoArgentina(ultimo).slice(0, 4));
    const puntosDe = new Map(
      ranking
        .filter((r) => r.circuitoId === t.circuitoId && r.tipo === t.tipo && r.anio === anio)
        .map((r) => [r.jugadorId, r.puntos]),
    );
    const parejas = confirmadas(t).map((p) => ({
      id: p.id,
      puntos: p.jugadorIds.reduce((s, j) => s + (puntosDe.get(j) ?? 0), 0),
    }));
    return { torneoId: t.id, ...filasDelFixture(armarZonas(parejas, azar), nuevoId) };
  });

  const enGrupo = new Set(programables.map((t) => t.id));
  const datos: DatosHorarios = { torneos: [], canchas: [], zonas: [], llave: [], fijos: [] };
  const canchas = new Map<string, string>();
  for (const t of torneos) {
    const jugadoresDe = new Map(t.parejas.map((p) => [p.id, p.jugadorIds]));
    for (const c of t.canchas) canchas.set(c.id, c.complejoId);
    if (!enGrupo.has(t.id)) {
      datos.fijos.push(...fijos(t, jugadoresDe));
      continue;
    }
    datos.torneos.push({
      id: t.id,
      sedeId: t.complejoId,
      canchaIds: t.canchas.map((c) => c.id),
      jornadas: t.jornadas,
    });
    const nuevo = nuevos.find((n) => n.torneoId === t.id);
    const zonas = (nuevo?.zonas ?? t.zonas).map((z) => ({
      id: z.id,
      parejas: nuevo
        ? nuevo.parejas.filter((p) => p.zonaId === z.id).length
        : t.parejas.filter((p) => p.zonaId === z.id).length,
    }));
    const h = paraHorarios(t.id, zonas, nuevo?.partidos ?? t.partidos, jugadoresDe);
    datos.zonas.push(...h.zonas);
    datos.llave.push(...h.llave);
  }
  datos.canchas = [...canchas].map(([id, complejoId]) => ({ id, complejoId }));

  const { horarios, avisos } = programarHorarios(datos, semilla);
  return {
    nuevos,
    horarios: [...horarios].map(([id, h]) => ({
      id,
      canchaId: h?.canchaId ?? null,
      inicio: h?.inicio ?? null,
    })),
    avisos: avisos
      .filter((a) => a.torneoId === torneoId)
      .map(({ codigo, mensaje }) => ({ codigo, mensaje })),
    torneosAfectados: programables
      .filter((t) => t.id !== torneoId)
      .map((t) => ({ id: t.id, nombre: t.nombre })),
  };
}

function fijos(t: TorneoLeido, jugadoresDe: Map<string, string[]>): PartidoFijo[] {
  return t.partidos.flatMap((p) =>
    p.canchaId && p.inicio
      ? [
          {
            canchaId: p.canchaId,
            inicio: p.inicio,
            jugadorIds: [p.pareja1Id, p.pareja2Id].flatMap((id) =>
              id ? (jugadoresDe.get(id) ?? []) : [],
            ),
          },
        ]
      : [],
  );
}

import { MINUTOS_POR_PARTIDO } from '@padelpro/shared';

// SDD 4.5: partidos en total para N parejas.
export function partidosDelTorneo(parejas: number): number {
  if (parejas <= 5) return (parejas * (parejas - 1)) / 2; // zona única, todos contra todos
  const zonas = Math.ceil(parejas / 4);
  const llave = 2 ** Math.ceil(Math.log2(2 * zonas));
  const terceros = Math.min(llave - 2 * zonas, zonas);
  // Cada zona juega un partido por pareja (3 las de 3, 4 las de 4); la llave, uno menos que sus clasificados.
  return parejas + 2 * zonas + terceros - 1;
}

interface Franja {
  inicio: Date;
  fin: Date;
}

export interface TorneoParaTurnos {
  id: string;
  parejas: number;
  canchaIds: string[];
  jornadas: Franja[];
}

const seSuperponen = (a: Franja, b: Franja): boolean => a.inicio < b.fin && b.inicio < a.fin;

type ConTurnos = Omit<TorneoParaTurnos, 'parejas'>;
const compartenTurnos = (a: ConTurnos, b: ConTurnos): boolean =>
  a.canchaIds.some((c) => b.canchaIds.includes(c)) &&
  a.jornadas.some((x) => b.jornadas.some((y) => seSuperponen(x, y)));

// SDD 4.6: en cada jornada y cancha, un turno cada 90 minutos mientras termine dentro de la franja.
const turnosEn = (f: Franja): number =>
  Math.floor((f.fin.getTime() - f.inicio.getTime()) / (MINUTOS_POR_PARTIDO * 60_000));

// SDD 4.6: el torneo y los que comparten con él canchas en horarios superpuestos, en forma directa
// o a través de otro. El que llama filtra antes los estados que no cuentan.
export function grupoQueSeProgramaJunto<T extends Omit<TorneoParaTurnos, 'parejas'>>(
  torneoId: string,
  torneos: readonly T[],
): T[] {
  const grupo = torneos.filter((t) => t.id === torneoId);
  for (let i = 0; i < grupo.length; i++) {
    for (const t of torneos) {
      if (!grupo.includes(t) && compartenTurnos(grupo[i], t)) grupo.push(t);
    }
  }
  return grupo;
}

// SDD P-05 y RF-37: suma los partidos del torneo y de los que comparten con él canchas en horarios
// superpuestos (en forma directa o a través de otro), y cuenta cada turno una vez.
export function turnosYPartidos(
  torneoId: string,
  torneos: TorneoParaTurnos[],
): { turnos: number; partidos: number } {
  const grupo = grupoQueSeProgramaJunto(torneoId, torneos);

  const franjasPorCancha = new Map<string, Franja[]>();
  for (const t of grupo) {
    for (const c of t.canchaIds) {
      franjasPorCancha.set(c, [...(franjasPorCancha.get(c) ?? []), ...t.jornadas]);
    }
  }
  let turnos = 0;
  for (const franjas of franjasPorCancha.values()) {
    // En una cancha, las franjas que se pisan se unen: un mismo horario no da dos turnos.
    const ordenadas = [...franjas].sort((a, b) => a.inicio.getTime() - b.inicio.getTime());
    let actual: Franja | undefined;
    for (const f of ordenadas) {
      if (actual && f.inicio < actual.fin) {
        if (f.fin > actual.fin) actual = { inicio: actual.inicio, fin: f.fin };
        continue;
      }
      if (actual) turnos += turnosEn(actual);
      actual = f;
    }
    if (actual) turnos += turnosEn(actual);
  }

  return { turnos, partidos: grupo.reduce((s, t) => s + partidosDelTorneo(t.parejas), 0) };
}

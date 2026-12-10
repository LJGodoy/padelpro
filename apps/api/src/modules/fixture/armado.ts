import { randomUUID } from 'node:crypto';
import { MINUTOS_POR_PARTIDO, type RondaLlave } from '@padelpro/shared';
import type { PartidoLlaveHorario, ZonaHorario } from '../../reglas/horarios';
import { esqueletoDeLlave, origenDePuesto } from '../../reglas/llave';
import { partidosDeZona, type Zona } from '../../reglas/zonas';

// Partido tal como se guarda (tabla partidos), sin horario ni resultado.
export interface PartidoFila {
  id: string;
  numero: number;
  zonaId: string | null;
  ronda: RondaLlave | null;
  pareja1Id: string | null;
  pareja2Id: string | null;
  ganadorPasaAId: string | null;
  ganadorLado: number | null;
  perdedorPasaAId: string | null;
  perdedorLado: number | null;
}

export interface FixtureNuevo {
  zonas: { id: string; letra: string }[];
  parejas: { id: string; zonaId: string; ordenEnZona: number; sorteo: number }[];
  partidos: PartidoFila[];
}

// Por distancia a la final.
const RONDAS: RondaLlave[] = ['FINAL', 'SEMIFINAL', 'CUARTOS', 'OCTAVOS', 'DIECISEISAVOS'];

type Origen = number | { ganadorDe: number } | { perdedorDe: number } | { puesto: number };

// Cada lado que sale de otro partido deja anotado en ese partido a cuál pasa (modelo de datos 4).
function enlazar(lista: PartidoFila[], k: number, lado: 1 | 2, origen: Origen): void {
  if (typeof origen !== 'object') return;
  if ('ganadorDe' in origen)
    Object.assign(lista[origen.ganadorDe], { ganadorPasaAId: lista[k].id, ganadorLado: lado });
  if ('perdedorDe' in origen)
    Object.assign(lista[origen.perdedorDe], { perdedorPasaAId: lista[k].id, perdedorLado: lado });
}

const vacio = (id: string, zonaId: string | null, ronda: RondaLlave | null): PartidoFila => ({
  id,
  numero: 0,
  zonaId,
  ronda,
  pareja1Id: null,
  pareja2Id: null,
  ganadorPasaAId: null,
  ganadorLado: null,
  perdedorPasaAId: null,
  perdedorLado: null,
});

// Filas de las zonas sorteadas y de la llave vacía. Numera primero las zonas, de la A en adelante,
// y después la llave por ronda.
export function filasDelFixture(zonas: Zona[], nuevoId: () => string = randomUUID): FixtureNuevo {
  const filasZonas = zonas.map((z) => ({ id: nuevoId(), letra: z.nombre }));
  const partidos: PartidoFila[] = [];
  zonas.forEach((z, i) => {
    const propios = z.partidos.map((p) => ({
      ...vacio(nuevoId(), filasZonas[i].id, null),
      pareja1Id: typeof p.a === 'number' ? z.parejas[p.a - 1].id : null,
      pareja2Id: typeof p.b === 'number' ? z.parejas[p.b - 1].id : null,
    }));
    z.partidos.forEach((p, k) => {
      enlazar(propios, k, 1, p.a);
      enlazar(propios, k, 2, p.b);
    });
    partidos.push(...propios);
  });
  if (zonas.length > 1) {
    const esqueleto = esqueletoDeLlave(zonas.length);
    const total = esqueleto[esqueleto.length - 1].ronda;
    const propios = esqueleto.map((p) => vacio(nuevoId(), null, RONDAS[total - p.ronda]));
    esqueleto.forEach((p, k) => {
      enlazar(propios, k, 1, p.a);
      enlazar(propios, k, 2, p.b);
    });
    partidos.push(...propios);
  }
  partidos.forEach((p, i) => (p.numero = i + 1));
  return {
    zonas: filasZonas,
    parejas: zonas.flatMap((z, i) =>
      z.parejas.map((p, k) => ({
        id: p.id,
        zonaId: filasZonas[i].id,
        ordenEnZona: k + 1,
        sorteo: p.sorteo,
      })),
    ),
    partidos,
  };
}

// Partidos de cada zona con su ronda (no se guarda: sale del orden, SDD 4.2) y la llave con los
// partidos que definen cada lugar, para programarHorarios.
export function paraHorarios(
  torneoId: string,
  zonas: { id: string; parejas: number }[],
  partidos: readonly PartidoFila[],
  jugadoresDe: ReadonlyMap<string, string[]>,
): { zonas: ZonaHorario[]; llave: PartidoLlaveHorario[] } {
  const ordenados = [...partidos].sort((a, b) => a.numero - b.numero);
  const pareja = (id: string) => ({ id, jugadorIds: jugadoresDe.get(id) ?? [] });
  return {
    zonas: zonas.map((z) => {
      const plantilla = partidosDeZona(z.parejas, zonas.length === 1);
      return {
        id: z.id,
        torneoId,
        partidos: ordenados
          .filter((p) => p.zonaId === z.id)
          .map((p, k) => ({
            id: p.id,
            ronda: plantilla[k]?.ronda ?? 1,
            parejas: p.pareja1Id && p.pareja2Id ? [pareja(p.pareja1Id), pareja(p.pareja2Id)] : null,
          })),
      };
    }),
    llave: ordenados
      .filter((p) => p.ronda !== null)
      .map((p) => {
        const de = (lado: number) =>
          ordenados.find((x) => x.ganadorPasaAId === p.id && x.ganadorLado === lado)?.id ?? null;
        return { id: p.id, torneoId, anteriores: [de(1), de(2)] };
      }),
  };
}

// "1ro de zona A", "2do de zona C" o "Mejor 3ro (2)": el lugar de los terceros, en el orden de los puestos.
const puestoEnLlave = (puesto: number, zonas: number): string => {
  const o = origenDePuesto(puesto, zonas);
  if ('tercero' in o) return `Mejor 3ro (${o.tercero})`;
  return `${o.puesto === 1 ? '1ro' : '2do'} de zona ${String.fromCharCode(65 + o.zona)}`;
};

// Texto de cada lugar vacío: el partido del que sale o, en la llave, el clasificado que le toca
// (SDD 4.5).
export function origenes(
  partidos: readonly PartidoFila[],
  zonas: number,
): Map<string, [string | null, string | null]> {
  const ordenados = [...partidos].sort((a, b) => a.numero - b.numero);
  const esqueleto = zonas > 1 ? esqueletoDeLlave(zonas) : [];
  const llave = ordenados.filter((p) => p.ronda !== null);
  const resultado = new Map<string, [string | null, string | null]>();
  for (const p of ordenados) {
    const lado = (n: 1 | 2): string | null => {
      if ((n === 1 ? p.pareja1Id : p.pareja2Id) !== null) return null;
      const ganador = ordenados.find((x) => x.ganadorPasaAId === p.id && x.ganadorLado === n);
      if (ganador) return `Ganador del partido ${ganador.numero}`;
      const perdedor = ordenados.find((x) => x.perdedorPasaAId === p.id && x.perdedorLado === n);
      if (perdedor) return `Perdedor del partido ${perdedor.numero}`;
      const molde = esqueleto[llave.indexOf(p)];
      const origen = molde && (n === 1 ? molde.a : molde.b);
      return origen && 'puesto' in origen ? puestoEnLlave(origen.puesto, zonas) : null;
    };
    resultado.set(p.id, [lado(1), lado(2)]);
  }
  return resultado;
}

export interface Ubicado {
  id: string;
  canchaId: string;
  inicio: Date;
  jugadorIds: string[];
}

const DURACION = MINUTOS_POR_PARTIDO * 60_000;

// RF-34: misma cancha, o algún jugador en común, en horarios que se pisan. Devuelve los propios
// que se superponen con cualquier otro partido de la lista.
export function superpuestos(propios: readonly Ubicado[], todos: readonly Ubicado[]): string[] {
  return propios
    .filter((p) =>
      todos.some(
        (o) =>
          o.id !== p.id &&
          Math.abs(o.inicio.getTime() - p.inicio.getTime()) < DURACION &&
          (o.canchaId === p.canchaId || o.jugadorIds.some((j) => p.jugadorIds.includes(j))),
      ),
    )
    .map((p) => p.id);
}

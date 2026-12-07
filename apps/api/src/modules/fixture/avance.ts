import type { ResultadoEntrada } from '@padelpro/shared';
import { cambiosEnLlave, ganadorPorBaja } from '../../reglas/correcciones';
import { armarLlave, esqueletoDeLlave, tercerosQueEntran, type Llave } from '../../reglas/llave';
import { ordenarEntreZonas, tablaDeZona, type Fila } from '../../reglas/posiciones';
import {
  instanciaDeLlave,
  instanciaZonaUnica,
  puntosDePareja,
  type Instancia,
} from '../../reglas/puntos';
import {
  resultadoAbandono,
  resultadoDeSets,
  resultadoWO,
  setValido,
  type ResultadoPartido,
  type SetJugado,
} from '../../reglas/resultados';
import type { PartidoFila } from './armado';

// Resultados, avance en la llave, bajas con W.O. y puntos (P-11). Funciones sin base (ADR-12).

export interface ResultadoGuardado {
  tipo: 'NORMAL' | 'WO' | 'ABANDONO';
  ganador: 1 | 2;
  sets: { games1: number; games2: number }[]; // desde la pareja 1
}
export interface PartidoEstado extends PartidoFila {
  resultado: ResultadoGuardado | null;
}
export interface ZonaEstado {
  id: string;
  parejas: { id: string; sorteo: number }[]; // por orden en la zona
}

const aGuardado = (r: ResultadoPartido): ResultadoGuardado => ({
  tipo: r.tipo,
  ganador: r.ganador === 'A' ? 1 : 2,
  sets: r.sets.map(([games1, games2]) => ({ games1, games2 })),
});

export function aResultado(r: ResultadoGuardado): ResultadoPartido {
  if (r.tipo === 'WO') return resultadoWO(r.ganador === 1 ? 'A' : 'B');
  // Un abandono se guarda con sets completos (SDD 4.3): se resume igual que uno normal.
  const res = resultadoDeSets(r.sets.map((s): SetJugado => [s.games1, s.games2]));
  if (!res) throw new RangeError('Resultado guardado inválido');
  return { ...res, tipo: r.tipo };
}

// SDD 4.3. Devuelve el resultado a guardar o el campo que hay que revisar.
export function resultadoDeEntrada(
  e: Pick<ResultadoEntrada, 'tipo' | 'ganador' | 'sets'>,
): ResultadoGuardado | { field: string; message: string } {
  if (e.tipo === 'WO') return aGuardado(resultadoWO(e.ganador === 2 ? 'B' : 'A'));
  const sets = (e.sets ?? []).map((s): SetJugado => [s.games1, s.games2]);
  if (e.tipo === 'NORMAL') {
    const malo = sets.findIndex((s) => !setValido(s));
    if (malo >= 0) {
      return { field: `sets.${malo}`, message: 'Un set termina 6-0 a 6-4, 7-5 o 7-6.' };
    }
    const r = resultadoDeSets(sets);
    return r
      ? aGuardado(r)
      : { field: 'sets', message: 'Gana la primera pareja que llega a 2 sets, sin sets de más.' };
  }
  const r =
    sets.length > 0 &&
    resultadoAbandono(sets.slice(0, -1), sets[sets.length - 1], e.ganador === 1 ? 'B' : 'A');
  return r
    ? aGuardado(r)
    : {
        field: 'sets',
        message: 'Revisá los sets: van los terminados y, al final, el que estaba en curso.',
      };
}

const woPara = (ganador: 1 | 2): ResultadoGuardado =>
  aGuardado(resultadoWO(ganador === 1 ? 'A' : 'B'));

const delaZona = (z: ZonaEstado, partidos: readonly PartidoEstado[]) =>
  partidos.filter((p) => p.zonaId === z.id);

// SDD 4.4 con los resultados cargados, en el orden en que se juegan.
export function tabla(z: ZonaEstado, partidos: readonly PartidoEstado[]): Fila[] {
  return tablaDeZona(
    z.parejas,
    delaZona(z, partidos)
      .filter((p) => p.resultado && p.pareja1Id && p.pareja2Id)
      .sort((a, b) => a.numero - b.numero)
      .map((p) => ({ a: p.pareja1Id!, b: p.pareja2Id!, resultado: aResultado(p.resultado!) })),
  );
}

const zonaCompleta = (z: ZonaEstado, partidos: readonly PartidoEstado[]): boolean =>
  delaZona(z, partidos).every((p) => p.resultado);

// SDD 4.5: con todas las zonas terminadas, cada clasificado recibe su puesto. null si falta alguna.
export function llaveDe(
  zonas: readonly ZonaEstado[],
  partidos: readonly PartidoEstado[],
): Llave | null {
  if (zonas.length < 2 || !zonas.every((z) => zonaCompleta(z, partidos))) return null;
  const tablas = zonas.map((z) => tabla(z, partidos));
  return armarLlave(
    ([1, 2, 3] as const).flatMap((puesto) =>
      ordenarEntreZonas(tablas.map((t, zona) => ({ ...t[puesto - 1], zona }))).map((f) => ({
        parejaId: f.id,
        zona: f.zona,
        puesto,
      })),
    ),
  );
}

// Posiciones de cada zona con `clasifica`: vacío hasta que se sabe (zona única: siempre vacío).
export function posiciones(
  zonas: readonly ZonaEstado[],
  partidos: readonly PartidoEstado[],
): (Fila & { clasifica: boolean | null })[][] {
  const llave = llaveDe(zonas, partidos);
  const enLlave = new Set(llave?.puestos.flatMap((c) => (c ? [c.parejaId] : [])));
  const terceros = tercerosQueEntran(zonas.length);
  return zonas.map((z) =>
    tabla(z, partidos).map((f, i) => {
      let clasifica: boolean | null = null;
      if (zonas.length > 1 && zonaCompleta(z, partidos)) {
        if (i < 2) clasifica = true;
        else if (i > 2 || terceros === 0 || f.descalificada) clasifica = false;
        else if (llave) clasifica = enLlave.has(f.id);
      }
      return { ...f, clasifica };
    }),
  );
}

// Recalcula quién juega cada partido a partir de los resultados, en orden de número (zonas, después
// la llave por ronda). Un resultado cuyo partido cambia de parejas se borra (SDD 4.7), y lo mismo
// todos los de la llave si clasifican otras parejas. Las retiradas y las descalificadas pierden por
// W.O. cada partido pendiente que les toque. Con los datos al día, no cambia nada.
export function propagar(
  zonas: readonly ZonaEstado[],
  partidos: readonly PartidoEstado[],
  retiradas: ReadonlySet<string>,
): { partidos: PartidoEstado[]; borrados: string[] } {
  const nuevos = [...partidos].sort((a, b) => a.numero - b.numero).map((p) => ({ ...p }));
  const borrados: string[] = [];
  const ganador = (p: PartidoEstado) =>
    p.resultado && (p.resultado.ganador === 1 ? p.pareja1Id : p.pareja2Id);
  const perdedor = (p: PartidoEstado) =>
    p.resultado && (p.resultado.ganador === 1 ? p.pareja2Id : p.pareja1Id);
  // undefined: el lado no sale de otro partido (pareja fija o puesto de la llave).
  const fuente = (p: PartidoEstado, lado: number): string | null | undefined => {
    const g = nuevos.find((x) => x.ganadorPasaAId === p.id && x.ganadorLado === lado);
    if (g) return ganador(g);
    const q = nuevos.find((x) => x.perdedorPasaAId === p.id && x.perdedorLado === lado);
    return q ? perdedor(q) : undefined;
  };
  const fijar = (p: PartidoEstado, c1: string | null, c2: string | null, borrar = false) => {
    if (p.resultado && (borrar || c1 !== p.pareja1Id || c2 !== p.pareja2Id)) {
      borrados.push(p.id);
      p.resultado = null;
    }
    p.pareja1Id = c1;
    p.pareja2Id = c2;
  };
  const woSiHayBaja = (p: PartidoEstado, bajas: ReadonlySet<string>) => {
    if (p.resultado || !p.pareja1Id || !p.pareja2Id) return;
    const g = ganadorPorBaja(p.pareja1Id, p.pareja2Id, bajas);
    if (g) p.resultado = woPara(g === p.pareja1Id ? 1 : 2);
  };
  const descalificadas = (z: ZonaEstado) =>
    tabla(z, nuevos).flatMap((f) => (f.descalificada ? [f.id] : []));

  for (const z of zonas) {
    for (const p of delaZona(z, nuevos)) {
      const [f1, f2] = [fuente(p, 1), fuente(p, 2)];
      fijar(p, f1 === undefined ? p.pareja1Id : f1, f2 === undefined ? p.pareja2Id : f2);
      woSiHayBaja(p, new Set([...retiradas, ...descalificadas(z)]));
    }
  }

  const llave = nuevos.filter((p) => p.ronda !== null);
  if (llave.length > 0) {
    const esqueleto = esqueletoDeLlave(zonas.length);
    const puestoDe = (i: number, lado: 1 | 2) => {
      const o = lado === 1 ? esqueleto[i].a : esqueleto[i].b;
      return 'puesto' in o ? o.puesto : null;
    };
    const ubicadas = llave.flatMap((p, i) =>
      ([1, 2] as const).flatMap((n) => {
        const c = n === 1 ? p.pareja1Id : p.pareja2Id;
        return c && puestoDe(i, n) !== null ? [c] : [];
      }),
    );
    const deseada = llaveDe(zonas, nuevos);
    const { rearmar, borrar } = cambiosEnLlave(
      ubicadas,
      deseada?.puestos.flatMap((c) => (c ? [c.parejaId] : [])) ?? [],
      llave.map((p) => ({ id: p.id, conResultado: p.resultado !== null })),
    );
    const bajas = new Set([...retiradas, ...zonas.flatMap(descalificadas)]);
    llave.forEach((p, i) => {
      const lado = (n: 1 | 2): string | null => {
        const f = fuente(p, n);
        if (f !== undefined) return f;
        const puesto = puestoDe(i, n);
        if (puesto === null) return null;
        if (!rearmar) return n === 1 ? p.pareja1Id : p.pareja2Id;
        return deseada?.puestos[puesto - 1]?.parejaId ?? null;
      };
      fijar(p, lado(1), lado(2), rearmar && borrar.includes(p.id));
      woSiHayBaja(p, bajas);
    });
  }
  return { partidos: nuevos, borrados };
}

const PAREJAS_EN_RONDA: Record<string, number> = {
  FINAL: 2,
  SEMIFINAL: 4,
  CUARTOS: 8,
  OCTAVOS: 16,
  DIECISEISAVOS: 32,
};

// SDD 4.8, con todos los resultados cargados. Solo las parejas que suman algo.
export function puntajes(
  zonas: readonly ZonaEstado[],
  partidos: readonly PartidoEstado[],
): { parejaId: string; instancia: Instancia; puntos: number }[] {
  const instancia = new Map<string, Instancia>();
  if (zonas.length === 1) {
    tabla(zonas[0], partidos).forEach((f, i) => instancia.set(f.id, instanciaZonaUnica(i + 1)));
  } else {
    for (const p of partidos.filter((x) => x.ronda !== null && x.resultado)) {
      const [g, q] =
        p.resultado!.ganador === 1 ? [p.pareja1Id!, p.pareja2Id!] : [p.pareja2Id!, p.pareja1Id!];
      instancia.set(q, instanciaDeLlave(PAREJAS_EN_RONDA[p.ronda!]));
      if (p.ronda === 'FINAL') instancia.set(g, 'CAMPEON');
    }
  }
  return zonas.flatMap((z) =>
    tabla(z, partidos).flatMap((f) => {
      // Perder por W.O. no es jugar.
      const jugados = partidos.filter(
        (p) =>
          p.resultado &&
          (p.pareja1Id === f.id || p.pareja2Id === f.id) &&
          !(
            p.resultado.tipo === 'WO' &&
            (p.resultado.ganador === 1 ? p.pareja2Id : p.pareja1Id) === f.id
          ),
      ).length;
      const inst = instancia.get(f.id) ?? 'ZONA';
      const puntos = puntosDePareja(inst, {
        descalificada: f.descalificada,
        partidosJugados: jugados,
      });
      return puntos > 0 ? [{ parejaId: f.id, instancia: inst, puntos }] : [];
    }),
  );
}

import { MINUTOS_POR_PARTIDO, aIsoArgentina, type Aviso } from '@padelpro/shared';
import { azarCon, mezclar } from './azar';

// SDD 4.6: horarios de los torneos que se programan juntos.

const PARTIDO = MINUTOS_POR_PARTIDO * 60_000;
const ESPERA_MAXIMA = 15 * 60_000;
const INTENTOS_AL_AZAR = 100;

export interface Franja {
  inicio: Date;
  fin: Date;
}
export interface CanchaHorario {
  id: string;
  complejoId: string;
}
export interface TorneoHorario {
  id: string;
  sedeId: string; // complejo de la sede principal
  canchaIds: string[];
  jornadas: Franja[];
}
export interface ParejaHorario {
  id: string;
  jugadorIds: string[];
}
export interface PartidoZonaHorario {
  id: string;
  ronda: number;
  // null: segunda ronda de una zona de 4, que depende de la primera y se reserva para sus ocho jugadores.
  parejas: [ParejaHorario, ParejaHorario] | null;
}
export interface ZonaHorario {
  id: string;
  torneoId: string;
  partidos: PartidoZonaHorario[];
}
export interface PartidoLlaveHorario {
  id: string;
  torneoId: string;
  // Los dos partidos de la llave que lo definen; null cuando ese lugar sale de las zonas (o es un bye).
  anteriores: [string | null, string | null];
}
// Partidos que no se mueven: ocupan su cancha y a sus jugadores.
export interface PartidoFijo {
  canchaId: string;
  inicio: Date;
  jugadorIds: string[];
}
export interface DatosHorarios {
  torneos: TorneoHorario[];
  canchas: CanchaHorario[];
  zonas: ZonaHorario[];
  llave: PartidoLlaveHorario[];
  fijos: PartidoFijo[];
}
export interface Horario {
  canchaId: string;
  complejoId: string;
  inicio: Date;
}
export type AvisoHorario = Aviso & { torneoId: string; partidoIds: string[] };
export interface Programacion {
  horarios: Map<string, Horario | null>; // null: sin horario
  avisos: AvisoHorario[];
}

interface Turno {
  inicio: number;
  finJornada: number;
  dia: string;
}
interface Torneo {
  id: string;
  sede: string;
  complejos: string[]; // la sede primero: a la misma hora se prefiere
  canchas: Map<string, string[]>; // por complejo
  turnos: Turno[];
  zonas: Zona[];
  llave: Llave[];
}
interface PartidoZona {
  id: string;
  jugadores: string[];
  parejaIds: string[];
  grupo?: string; // ronda sin parejas definidas: sus partidos comparten la reserva de jugadores
}
interface Zona {
  torneo: Torneo;
  rondas: PartidoZona[][];
  complejos: string[];
}
interface Llave {
  id: string;
  torneo: Torneo;
  anteriores: Array<Llave | null>;
  distancia: number; // rondas hasta la final
}
interface Ocupacion {
  inicio: number;
  complejo: string;
  dia: string;
  grupo?: string;
}
interface Asignado extends Ocupacion {
  cancha: string;
}

const cerca = (a: number, b: number, distancia: number): boolean =>
  a - b < distancia && b - a < distancia;
const diaDe = (ms: number): string => aIsoArgentina(new Date(ms)).slice(0, 10);

class Estado {
  canchas = new Map<string, number[]>();
  jugadores = new Map<string, Ocupacion[]>();
  carga = new Map<string, number>();
  asignados = new Map<string, Asignado>();
  fuera: string[] = [];

  constructor(fijos: Array<{ jugadorIds: string[] } & Asignado>) {
    for (const f of fijos) this.ocupar(f.jugadorIds, f);
  }

  canchaLibre(cancha: string, inicio: number): boolean {
    // Camino más usado: sin globales como Math, que en el contexto de Jest son mucho más lentos.
    const lista = this.canchas.get(cancha) ?? [];
    for (let i = 0; i < lista.length; i++) if (cerca(lista[i], inicio, PARTIDO)) return false;
    return true;
  }

  // Viajes: entre partidos del mismo día en complejos distintos queda un turno libre.
  libres(
    p: { jugadores: string[]; grupo?: string },
    inicio: number,
    complejo: string,
    dia: string,
  ): boolean {
    for (let j = 0; j < p.jugadores.length; j++) {
      const lista = this.jugadores.get(p.jugadores[j]) ?? [];
      for (let i = 0; i < lista.length; i++) {
        const o = lista[i];
        if (p.grupo && o.grupo === p.grupo) continue;
        const minimo = o.dia === dia && o.complejo !== complejo ? 2 * PARTIDO : PARTIDO;
        if (cerca(o.inicio, inicio, minimo)) return false;
      }
    }
    return true;
  }

  poner(id: string, jugadores: string[], a: Asignado): void {
    this.ocupar(jugadores, a);
    this.asignados.set(id, a);
  }

  sacar(id: string, jugadores: string[]): void {
    const a = this.asignados.get(id);
    if (!a) return;
    const quitar = <T>(lista: T[] | undefined, x: T) => lista?.splice(lista.indexOf(x), 1);
    quitar(this.canchas.get(a.cancha), a.inicio);
    for (const j of jugadores) quitar(this.jugadores.get(j), a);
    this.carga.set(a.complejo, (this.carga.get(a.complejo) ?? 0) - 1);
    this.asignados.delete(id);
  }

  private ocupar(jugadores: string[], a: Asignado): void {
    const agregar = <T>(m: Map<string, T[]>, k: string, x: T) => {
      const lista = m.get(k);
      if (lista) lista.push(x);
      else m.set(k, [x]);
    };
    agregar(this.canchas, a.cancha, a.inicio);
    for (const j of jugadores) agregar(this.jugadores, j, a);
    this.carga.set(a.complejo, (this.carga.get(a.complejo) ?? 0) + 1);
  }
}

// Reparte los elementos de cada grupo en proporción a su tamaño: con 4 y 2, sale a a b a a b.
function intercalar<T>(grupos: T[][]): T[] {
  return grupos
    .flatMap((g, i) => g.map((x, k) => ({ x, i, clave: (k + 0.5) / g.length })))
    .sort((a, b) => a.clave - b.clave || a.i - b.i)
    .map((e) => e.x);
}

function preparar(datos: DatosHorarios): { torneos: Torneo[]; partidoTorneo: Map<string, string> } {
  const complejoDe = new Map(datos.canchas.map((c) => [c.id, c.complejoId]));
  const torneos = datos.torneos.map((t): Torneo => {
    const canchas = new Map<string, string[]>();
    for (const c of t.canchaIds) {
      const complejo = complejoDe.get(c) ?? c;
      canchas.set(complejo, [...(canchas.get(complejo) ?? []), c]);
    }
    const turnos: Turno[] = [];
    for (const j of t.jornadas) {
      const fin = j.fin.getTime();
      for (let s = j.inicio.getTime(); s + PARTIDO <= fin; s += PARTIDO) {
        turnos.push({ inicio: s, finJornada: fin, dia: diaDe(s) });
      }
    }
    turnos.sort((a, b) => a.inicio - b.inicio);
    const complejos = [...canchas.keys()].sort(
      (a, b) => Number(b === t.sedeId) - Number(a === t.sedeId),
    );
    return { id: t.id, sede: t.sedeId, complejos, canchas, turnos, zonas: [], llave: [] };
  });
  const porId = new Map(torneos.map((t) => [t.id, t]));
  const partidoTorneo = new Map<string, string>();

  for (const z of datos.zonas) {
    const torneo = porId.get(z.torneoId);
    if (!torneo) continue;
    const jugadoresZona = [
      ...new Set(z.partidos.flatMap((p) => p.parejas?.flatMap((x) => x.jugadorIds) ?? [])),
    ];
    const rondas = [...new Set(z.partidos.map((p) => p.ronda))]
      .sort((a, b) => a - b)
      .map((r) =>
        z.partidos
          .filter((p) => p.ronda === r)
          .map((p) => ({
            id: p.id,
            jugadores: p.parejas ? p.parejas.flatMap((x) => x.jugadorIds) : jugadoresZona,
            parejaIds: p.parejas?.map((x) => x.id) ?? [],
            grupo: p.parejas ? undefined : `${z.id}/${r}`,
          })),
      );
    torneo.zonas.push({ torneo, rondas, complejos: torneo.complejos });
    for (const p of z.partidos) partidoTorneo.set(p.id, torneo.id);
  }
  for (const t of torneos) {
    // La zona única va en la sede principal (si el torneo no tiene canchas ahí, en cualquiera).
    if (t.zonas.length === 1 && t.canchas.has(t.sede)) t.zonas[0].complejos = [t.sede];
  }

  const llaves = new Map<string, Llave>();
  for (const b of datos.llave) {
    const torneo = porId.get(b.torneoId);
    if (!torneo) continue;
    const l: Llave = { id: b.id, torneo, anteriores: [], distancia: 0 };
    llaves.set(b.id, l);
    torneo.llave.push(l);
    partidoTorneo.set(b.id, torneo.id);
  }
  for (const b of datos.llave) {
    const l = llaves.get(b.id);
    if (l) l.anteriores = b.anteriores.map((a) => (a === null ? null : (llaves.get(a) ?? null)));
  }
  // La final no define a nadie: distancia 0. Los que la definen, 1 (semifinales), y así.
  const definidos = new Set(datos.llave.flatMap((b) => b.anteriores));
  const marcar = (l: Llave, d: number): void => {
    l.distancia = d;
    for (const a of l.anteriores) if (a) marcar(a, d + 1);
  };
  for (const l of llaves.values()) if (!definidos.has(l.id)) marcar(l, 0);

  return { torneos, partidoTorneo };
}

interface Lugar {
  cancha: string;
  complejo: string;
  turno: Turno;
}

function primerTurno(
  e: Estado,
  t: Torneo,
  complejos: string[],
  desde: number,
  puede: (inicio: number, complejo: string, dia: string) => boolean,
): Lugar | null {
  let i = 0;
  for (let hasta = t.turnos.length; i < hasta;) {
    const medio = (i + hasta) >> 1;
    if (t.turnos[medio].inicio < desde) i = medio + 1;
    else hasta = medio;
  }
  for (; i < t.turnos.length; i++) {
    const turno = t.turnos[i];
    for (const complejo of complejos) {
      const cancha = (t.canchas.get(complejo) ?? []).find((c) => e.canchaLibre(c, turno.inicio));
      if (cancha && puede(turno.inicio, complejo, turno.dia)) return { cancha, complejo, turno };
    }
  }
  return null;
}

const asignar = (l: Lugar, grupo?: string): Asignado => ({
  grupo,
  cancha: l.cancha,
  complejo: l.complejo,
  inicio: l.turno.inicio,
  dia: l.turno.dia,
});

// Coloca ronda por ronda en el primer turno posible de un complejo. Devuelve lo colocado.
function zonaEnComplejo(
  e: Estado,
  z: Zona,
  complejo: string,
): Array<{ p: PartidoZona; a: Asignado }> {
  const puestos: Array<{ p: PartidoZona; a: Asignado }> = [];
  let desde = -Infinity;
  for (const ronda of z.rondas) {
    let fin = desde;
    for (const p of ronda) {
      const lugar = primerTurno(e, z.torneo, [complejo], desde, (i, c, d) => e.libres(p, i, c, d));
      if (!lugar) return puestos;
      const a = asignar(lugar, p.grupo);
      e.poner(p.id, p.jugadores, a);
      puestos.push({ p, a });
      fin = Math.max(fin, lugar.turno.inicio + PARTIDO);
    }
    desde = fin;
  }
  return puestos;
}

// Estrategia seguida: todas las rondas en turnos consecutivos de un complejo, en el primer momento posible.
function zonaSeguida(e: Estado, z: Zona, prefiereSede: boolean): void {
  const t = z.torneo;
  for (const turno of t.turnos) {
    if (turno.inicio + z.rondas.length * PARTIDO > turno.finJornada) continue;
    const posibles = z.complejos.flatMap((complejo) => {
      const plan: Array<{ p: PartidoZona; a: Asignado }> = [];
      for (let i = 0; i < z.rondas.length; i++) {
        const inicio = turno.inicio + i * PARTIDO;
        const ronda = z.rondas[i];
        for (const p of ronda) if (!e.libres(p, inicio, complejo, turno.dia)) return [];
        const canchas = (t.canchas.get(complejo) ?? []).filter((c) => e.canchaLibre(c, inicio));
        if (canchas.length < ronda.length) return [];
        ronda.forEach((p, k) =>
          plan.push({
            p,
            a: { cancha: canchas[k], complejo, inicio, dia: turno.dia, grupo: p.grupo },
          }),
        );
      }
      return [{ complejo, plan }];
    });
    if (posibles.length === 0) continue;
    const carga = (c: string) => e.carga.get(c) ?? 0;
    const elegido =
      (prefiereSede && posibles.find((x) => x.complejo === t.sede)) ||
      posibles.reduce((a, b) => (carga(b.complejo) < carga(a.complejo) ? b : a));
    for (const { p, a } of elegido.plan) e.poner(p.id, p.jugadores, a);
    return;
  }
  // Sin turnos consecutivos: primer turno posible, en el complejo donde entran más partidos y terminan antes.
  let mejor: Array<{ p: PartidoZona; a: Asignado }> = [];
  const fin = (lista: typeof mejor) => Math.max(...lista.map((x) => x.a.inicio));
  for (const complejo of z.complejos) {
    const puestos = zonaEnComplejo(e, z, complejo);
    if (
      puestos.length > mejor.length ||
      (puestos.length === mejor.length && fin(puestos) < fin(mejor))
    ) {
      mejor = puestos;
    }
    for (const { p } of puestos) e.sacar(p.id, p.jugadores);
  }
  for (const { p, a } of mejor) e.poner(p.id, p.jugadores, a);
}

// Estrategia compacta: ronda por ronda, alternando torneos, cada partido en el primer turno posible.
function zonasCompactas(e: Estado, zonas: Zona[]): void {
  const complejo = new Map<Zona, string>();
  const desde = new Map<Zona, number>();
  const trabada = new Set<Zona>();
  const rondas = Math.max(0, ...zonas.map((z) => z.rondas.length));
  for (let r = 0; r < rondas; r++) {
    for (const z of zonas) {
      if (r >= z.rondas.length || trabada.has(z)) continue;
      const inicioRonda = desde.get(z) ?? -Infinity;
      let fin = inicioRonda;
      for (const p of z.rondas[r]) {
        const fijo = complejo.get(z);
        const lugar = primerTurno(
          e,
          z.torneo,
          fijo ? [fijo] : z.complejos,
          inicioRonda,
          (i, c, d) => e.libres(p, i, c, d),
        );
        if (!lugar) {
          trabada.add(z);
          continue;
        }
        e.poner(p.id, p.jugadores, asignar(lugar, p.grupo));
        complejo.set(z, lugar.complejo);
        fin = Math.max(fin, lugar.turno.inicio + PARTIDO);
      }
      desde.set(z, fin);
    }
  }
}

const partidosDeZonas = (t: Torneo): PartidoZona[] => t.zonas.flatMap((z) => z.rondas.flat());

// La llave: rondas más lejanas a la final primero, cada partido en el primer turno posible.
function colocarLlave(e: Estado, llave: Llave[]): void {
  // Por día y complejo, el último final de los partidos que definen cada uno (viajes).
  type Finales = Map<string, Map<string, number>>;
  const sumar = (finales: Finales, a: Asignado) => {
    const dia = finales.get(a.dia) ?? new Map<string, number>();
    if (a.inicio + PARTIDO > (dia.get(a.complejo) ?? 0)) dia.set(a.complejo, a.inicio + PARTIDO);
    finales.set(a.dia, dia);
  };
  // Zonas de cada torneo: null si alguna quedó sin horario (su llave tampoco lo tiene).
  const zonas = new Map<Torneo, { fin: number; finales: Finales } | null>();
  for (const b of llave) {
    const t = b.torneo;
    if (!zonas.has(t)) {
      const asignados = partidosDeZonas(t).map((p) => e.asignados.get(p.id));
      const finales: Finales = new Map();
      for (const a of asignados) if (a) sumar(finales, a);
      const completas = asignados.every((a) => a);
      zonas.set(
        t,
        completas
          ? { fin: Math.max(...asignados.map((a) => (a as Asignado).inicio + PARTIDO)), finales }
          : null,
      );
    }
    const deZonas = zonas.get(t);
    const anteriores = b.anteriores
      .filter((a): a is Llave => a !== null)
      .map((a) => e.asignados.get(a.id));
    if (!deZonas || anteriores.some((a) => !a)) continue;
    const desde = Math.max(deZonas.fin, ...anteriores.map((a) => (a as Asignado).inicio + PARTIDO));
    const finales: Finales = new Map();
    if (b.anteriores.includes(null))
      for (const [d, m] of deZonas.finales) finales.set(d, new Map(m));
    for (const a of anteriores) sumar(finales, a as Asignado);
    const puede = (inicio: number, complejo: string, dia: string): boolean => {
      for (const [c, fin] of finales.get(dia) ?? [])
        if (c !== complejo && inicio < fin + PARTIDO) return false;
      return true;
    };

    let lugar: Lugar | null;
    if (b.distancia <= 1) {
      lugar = t.canchas.has(t.sede) ? primerTurno(e, t, [t.sede], desde, puede) : null;
      if (!lugar) {
        lugar = primerTurno(
          e,
          t,
          t.complejos.filter((c) => c !== t.sede),
          desde,
          puede,
        );
        if (lugar) e.fuera.push(b.id);
      }
    } else {
      lugar = primerTurno(e, t, t.complejos, desde, puede);
    }
    if (lugar) e.poner(b.id, [], asignar(lugar));
  }
}

// Esperas (RF-33): más de 15 minutos entre dos partidos del mismo día de una pareja,
// o entre un partido de la llave y los de la ronda anterior que lo definen.
function esperas(e: Estado, torneos: Torneo[]): string[] {
  const conEspera: string[] = [];
  const espera = (antes: Asignado, despues: Asignado) =>
    antes.dia === despues.dia && despues.inicio - (antes.inicio + PARTIDO) > ESPERA_MAXIMA;
  for (const t of torneos) {
    for (const z of t.zonas) {
      const porPareja = new Map<string, Array<{ id: string; a: Asignado }>>();
      for (const [r, ronda] of z.rondas.entries()) {
        for (const p of ronda) {
          const a = e.asignados.get(p.id);
          if (!a) continue;
          for (const pareja of p.parejaIds)
            porPareja.set(pareja, [...(porPareja.get(pareja) ?? []), { id: p.id, a }]);
          // Sin parejas definidas: se compara con cada partido de la ronda anterior.
          if (p.parejaIds.length === 0 && r > 0) {
            const previos = z.rondas[r - 1].map((x) => e.asignados.get(x.id));
            if (previos.some((x) => x && espera(x, a))) conEspera.push(p.id);
          }
        }
      }
      for (const lista of porPareja.values()) {
        lista.sort((x, y) => x.a.inicio - y.a.inicio);
        for (let i = 1; i < lista.length; i++)
          if (espera(lista[i - 1].a, lista[i].a)) conEspera.push(lista[i].id);
      }
    }
    const ultimasRondas = t.zonas.flatMap((z) => z.rondas[z.rondas.length - 1] ?? []);
    for (const b of t.llave) {
      const a = e.asignados.get(b.id);
      if (!a) continue;
      const previos = [
        ...(b.anteriores.includes(null) ? ultimasRondas.map((p) => p.id) : []),
        ...b.anteriores.filter((x): x is Llave => x !== null).map((x) => x.id),
      ].map((id) => e.asignados.get(id));
      if (previos.some((x) => x && espera(x, a))) conEspera.push(b.id);
    }
  }
  return conEspera;
}

interface Intento {
  e: Estado;
  colocados: number;
  esperas: () => string[]; // se calcula solo si hace falta desempatar
}

function intentar(
  torneos: Torneo[],
  fijos: Array<{ jugadorIds: string[] } & Asignado>,
  llave: Llave[],
  zonas: Zona[],
  estrategia: 'seguida' | 'compacta',
  prefiereSede: boolean,
): Intento {
  const e = new Estado(fijos);
  if (estrategia === 'seguida') for (const z of zonas) zonaSeguida(e, z, prefiereSede);
  else zonasCompactas(e, zonas);
  colocarLlave(e, llave);
  let calculadas: string[] | undefined;
  return { e, colocados: e.asignados.size, esperas: () => (calculadas ??= esperas(e, torneos)) };
}

const mejor = (a: Intento, b: Intento): Intento =>
  b.colocados > a.colocados ||
  (b.colocados === a.colocados &&
    (b.e.fuera.length < a.e.fuera.length ||
      (b.e.fuera.length === a.e.fuera.length && b.esperas().length < a.esperas().length)))
    ? b
    : a;

// Misma entrada y misma semilla: misma programación.
export function programarHorarios(datos: DatosHorarios, semilla: number): Programacion {
  const { torneos, partidoTorneo } = preparar(datos);
  const complejoDe = new Map(datos.canchas.map((c) => [c.id, c.complejoId]));
  const fijos = datos.fijos.map((f) => ({
    jugadorIds: f.jugadorIds,
    cancha: f.canchaId,
    complejo: complejoDe.get(f.canchaId) ?? f.canchaId,
    inicio: f.inicio.getTime(),
    dia: diaDe(f.inicio.getTime()),
  }));
  const zonas = intercalar(torneos.map((t) => t.zonas));
  const distancias = Math.max(0, ...torneos.flatMap((t) => t.llave.map((l) => l.distancia)));
  const llave: Llave[] = [];
  for (let d = distancias; d >= 0; d--)
    llave.push(...intercalar(torneos.map((t) => t.llave.filter((l) => l.distancia === d))));
  const total = partidoTorneo.size;

  const correr = (orden: Zona[], estrategia: 'seguida' | 'compacta', prefiereSede: boolean) =>
    intentar(torneos, fijos, llave, orden, estrategia, prefiereSede);
  let elegido = mejor(correr(zonas, 'seguida', false), correr(zonas, 'compacta', false));
  const azar = azarCon(semilla);
  for (
    let i = 0;
    i < INTENTOS_AL_AZAR && (elegido.colocados < total || elegido.e.fuera.length > 0);
    i++
  ) {
    elegido = mejor(elegido, correr(mezclar(zonas, azar), 'seguida', i % 2 === 1));
  }

  const horarios = new Map<string, Horario | null>();
  for (const id of partidoTorneo.keys()) {
    const a = elegido.e.asignados.get(id);
    horarios.set(
      id,
      a ? { canchaId: a.cancha, complejoId: a.complejo, inicio: new Date(a.inicio) } : null,
    );
  }
  const avisos: AvisoHorario[] = [];
  const avisar = (codigo: Aviso['codigo'], ids: string[], mensaje: (n: number) => string) => {
    for (const t of torneos) {
      const partidoIds = [...new Set(ids.filter((id) => partidoTorneo.get(id) === t.id))];
      if (partidoIds.length > 0)
        avisos.push({ torneoId: t.id, codigo, mensaje: mensaje(partidoIds.length), partidoIds });
    }
  };
  avisar(
    'TURNOS_INSUFICIENTES',
    [...horarios].filter(([, h]) => !h).map(([id]) => id),
    (n) =>
      n === 1
        ? 'Los turnos no alcanzan: 1 partido quedó sin horario.'
        : `Los turnos no alcanzan: ${n} partidos quedaron sin horario.`,
  );
  avisar('FUERA_DE_SEDE', elegido.e.fuera, (n) =>
    n === 1
      ? '1 partido de semifinal o final va fuera de la sede principal.'
      : `${n} partidos de semifinal o final van fuera de la sede principal.`,
  );
  avisar('PARTIDOS_NO_SEGUIDOS', elegido.esperas(), (n) =>
    n === 1
      ? '1 partido tiene más de 15 minutos de espera.'
      : `${n} partidos tienen más de 15 minutos de espera.`,
  );
  return { horarios, avisos };
}

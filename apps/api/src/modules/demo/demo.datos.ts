import {
  aIsoArgentina,
  desdeHoraArgentina,
  type ResultadoEntrada,
  type TipoTorneo,
} from '@padelpro/shared';
import type { Prisma } from '@prisma/client';
import { azarCon, type Azar } from '../../reglas/azar';
import { incumplimiento, type CircuitoParaElegir } from '../../reglas/elegibilidad';
import { slugDe } from '../circuitos/circuitos.service';
import {
  propagar,
  puntajes,
  resultadoDeEntrada,
  type PartidoEstado,
  type ResultadoGuardado,
  type ZonaEstado,
} from '../fixture/avance';
import { planificar, type PuntosRanking, type TorneoLeido } from '../fixture/programacion';

// P-14: datos de una cuenta de demostración, armados en memoria con las mismas reglas que el uso
// real (elegibilidad, zonas, llave, horarios, resultados y puntos), para guardarlos de una vez.

export interface Aleatorio {
  id: () => string; // uuid
  codigo: () => string; // código público del torneo (20 caracteres)
  sufijo: () => string; // minúsculas y números: el slug es único entre todos los dueños
}

export interface DatosDemo {
  complejos: Prisma.ComplejoCreateManyInput[];
  canchas: Prisma.CanchaCreateManyInput[];
  circuitos: Prisma.CircuitoCreateManyInput[];
  jugadores: Prisma.JugadorCreateManyInput[];
  torneos: (Prisma.TorneoCreateManyInput & { id: string })[];
  torneoCanchas: Prisma.TorneoCanchaCreateManyInput[];
  jornadas: Prisma.JornadaCreateManyInput[];
  zonas: Prisma.ZonaCreateManyInput[];
  parejas: Prisma.ParejaCreateManyInput[];
  parejaJugadores: Prisma.ParejaJugadorCreateManyInput[];
  partidos: Prisma.PartidoCreateManyInput[];
  sets: Prisma.SetPartidoCreateManyInput[];
  puntajes: Prisma.PuntajeCreateManyInput[];
  cambiosCategoria: Prisma.CambioCategoriaCreateManyInput[];
}

// Semilla fija: todas las demos tienen los mismos jugadores, parejas y resultados (cambian ids,
// códigos y fechas, que van relativas a hoy).
export const SEMILLA_DEMO = 20_261_207;

const DIA = 86_400_000;

const HOMBRES = [
  'Juan',
  'Martín',
  'Santiago',
  'Facundo',
  'Nicolás',
  'Matías',
  'Lucas',
  'Federico',
  'Gonzalo',
  'Agustín',
  'Tomás',
  'Diego',
  'Pablo',
  'Sebastián',
  'Leandro',
  'Franco',
  'Ezequiel',
  'Emiliano',
  'Hernán',
  'Maximiliano',
  'Rodrigo',
  'Joaquín',
  'Ignacio',
  'Bruno',
  'Cristian',
  'Mariano',
  'Germán',
  'Damián',
  'Alejandro',
  'Walter',
];
const MUJERES = [
  'María',
  'Lucía',
  'Sofía',
  'Valentina',
  'Camila',
  'Florencia',
  'Agustina',
  'Julieta',
  'Micaela',
  'Carolina',
  'Paula',
  'Victoria',
  'Rocío',
  'Belén',
  'Natalia',
  'Daniela',
  'Antonella',
  'Milagros',
  'Romina',
  'Gabriela',
  'Luciana',
  'Josefina',
  'Celeste',
  'Brenda',
  'Melina',
  'Lorena',
  'Silvina',
  'Ana',
  'Guadalupe',
  'Candela',
];
const APELLIDOS = [
  'González',
  'Rodríguez',
  'Gómez',
  'Fernández',
  'López',
  'Díaz',
  'Martínez',
  'Pérez',
  'García',
  'Sánchez',
  'Romero',
  'Sosa',
  'Torres',
  'Álvarez',
  'Ruiz',
  'Ramírez',
  'Flores',
  'Benítez',
  'Acosta',
  'Medina',
  'Herrera',
  'Suárez',
  'Aguirre',
  'Giménez',
  'Gutiérrez',
  'Pereyra',
  'Molina',
  'Castro',
  'Ortiz',
  'Silva',
  'Núñez',
  'Luna',
  'Juárez',
  'Cabrera',
  'Ríos',
  'Morales',
  'Paz',
  'Ferreyra',
  'Domínguez',
  'Vera',
  'Peralta',
  'Ledesma',
  'Ojeda',
  'Vega',
  'Carrizo',
  'Quiroga',
  'Castillo',
  'Ponce',
  'Figueroa',
  'Villalba',
];
// [categoría, cantidad]: 70 hombres y 60 mujeres, de 3ra a 8va.
const CATEGORIAS_HOMBRES: [number, number][] = [
  [3, 6],
  [4, 12],
  [5, 12],
  [6, 16],
  [7, 14],
  [8, 10],
];
const CATEGORIAS_MUJERES: [number, number][] = [
  [3, 4],
  [4, 8],
  [5, 10],
  [6, 14],
  [7, 14],
  [8, 10],
];

const COMPLEJOS = [
  { nombre: 'Club Norte Pádel', direccion: 'Av. San Martín 2450, Vicente López' },
  { nombre: 'Oeste Pádel Center', direccion: 'Av. Rivadavia 15320, Haedo' },
];

type Especial = 'WO' | 'ABANDONO';
interface CircuitoDemo extends CircuitoParaElegir {
  nombre: string;
  sede: number; // índice del complejo
  canchas: number[]; // índices entre las 8 canchas (4 por complejo)
  tipo: TipoTorneo; // el del circuito: lo heredan sus 3 torneos (finalizado, en juego, inscripción abierta)
  diaFinalizado: number; // días desde hoy
  cargadosEnJuego: number; // resultados cargados, por número de partido
  especiales: Map<number, Especial>; // por número de partido, en el finalizado
}
const CIRCUITOS: CircuitoDemo[] = [
  {
    nombre: 'Circuito Norte 6ta',
    tipoCategoria: 'PURA',
    valorCategoria: 6,
    sede: 0,
    canchas: [0, 1, 2, 3],
    tipo: 'MASCULINO',
    diaFinalizado: -21,
    cargadosEnJuego: 14, // falta la segunda ronda de la zona D
    especiales: new Map([[18, 'WO']]),
  },
  {
    nombre: 'Liga del Oeste Suma 13',
    tipoCategoria: 'SUMA',
    valorCategoria: 13,
    sede: 1,
    canchas: [4, 5, 6, 7],
    tipo: 'MIXTO',
    diaFinalizado: -14,
    cargadosEnJuego: 18, // zonas terminadas y dos cuartos jugados
    especiales: new Map([[2, 'ABANDONO']]),
  },
  {
    nombre: 'Copa Ribera 4ta',
    tipoCategoria: 'PURA',
    valorCategoria: 4,
    sede: 0,
    canchas: [0, 1, 4, 5],
    tipo: 'FEMENINO',
    diaFinalizado: -28,
    cargadosEnJuego: 12, // falta toda la zona D
    especiales: new Map(),
  },
];
const NOMBRES_TORNEO = ['Apertura', 'Primavera', 'Fin de Año'];
const TIPO_TEXTO: Record<TipoTorneo, string> = {
  MASCULINO: 'Masculino',
  FEMENINO: 'Femenino',
  MIXTO: 'Mixto',
};

type Jugador = Prisma.JugadorCreateManyInput & { id: string };

const elegir = <T>(lista: readonly T[], azar: Azar): T => lista[Math.floor(azar() * lista.length)];

function listado(duenoId: string, azar: Azar, al: Aleatorio): Jugador[] {
  const dnis = new Set<string>();
  const nombres = new Set<string>();
  const crear = (sexo: 'MASCULINO' | 'FEMENINO', pila: string[], cats: [number, number][]) =>
    cats.flatMap(([categoria, n]) =>
      Array.from({ length: n }, (): Jugador => {
        let nombre: string, apellido: string, dni: string;
        do [nombre, apellido] = [elegir(pila, azar), elegir(APELLIDOS, azar)];
        while (nombres.has(`${nombre} ${apellido}`));
        do dni = String(20_000_000 + Math.floor(azar() * 25_000_000));
        while (dnis.has(dni));
        nombres.add(`${nombre} ${apellido}`);
        dnis.add(dni);
        const tel = Math.floor(azar() * 10_000)
          .toString()
          .padStart(4, '0');
        return {
          id: al.id(),
          duenoId,
          dni,
          nombre,
          apellido,
          sexo,
          categoria,
          telefono: `11 ${4000 + Math.floor(azar() * 6000)}-${tel}`,
        };
      }),
    );
  return [
    ...crear('MASCULINO', HOMBRES, CATEGORIAS_HOMBRES),
    ...crear('FEMENINO', MUJERES, CATEGORIAS_MUJERES),
  ];
}

// Parejas válidas (RN-03 a RN-13), preferentemente de jugadores de la categoría del circuito.
export function formarParejas(
  jugadores: readonly Jugador[],
  circuito: CircuitoParaElegir,
  tipo: TipoTorneo,
  cantidad: number,
  azar: Azar,
): [Jugador, Jugador][] {
  const objetivo =
    circuito.tipoCategoria === 'PURA' ? circuito.valorCategoria + 0.5 : circuito.valorCategoria / 2;
  const libres = jugadores
    .filter((j) => tipo === 'MIXTO' || j.sexo === tipo)
    .map((j) => ({ j, peso: Math.abs(j.categoria - objetivo) + azar() * 2 }))
    .sort((a, b) => a.peso - b.peso)
    .map((x) => x.j);
  const parejas: [Jugador, Jugador][] = [];
  while (parejas.length < cantidad && libres.length > 1) {
    const a = libres.shift()!;
    const k = libres.findIndex((b) => !incumplimiento(circuito, tipo, [a, b]));
    if (k >= 0) parejas.push([a, libres.splice(k, 1)[0]]);
  }
  if (parejas.length < cantidad) throw new Error('No alcanzan los jugadores de la demo.');
  return parejas;
}

const SETS: [number, number][] = [
  [6, 2],
  [6, 3],
  [6, 4],
  [7, 5],
  [6, 4],
  [7, 6],
  [6, 1],
  [6, 3],
];

// Pasa por resultadoDeEntrada, como lo que carga el dueño.
function resultadoAlAzar(azar: Azar, especial?: Especial): ResultadoGuardado {
  const ganador: 1 | 2 = azar() < 0.5 ? 1 : 2;
  const delGanador = ([g, p]: [number, number]) => ({
    games1: ganador === 1 ? g : p,
    games2: ganador === 1 ? p : g,
  });
  const delPerdedor = ([g, p]: [number, number]) => delGanador([p, g]);
  const entrada: Pick<ResultadoEntrada, 'tipo' | 'ganador' | 'sets'> =
    especial === 'WO'
      ? { tipo: 'WO', ganador }
      : especial === 'ABANDONO'
        ? { tipo: 'ABANDONO', ganador, sets: [delGanador(elegir(SETS, azar)), delGanador([3, 2])] }
        : {
            tipo: 'NORMAL',
            sets:
              azar() < 0.3
                ? [
                    delGanador(elegir(SETS, azar)),
                    delPerdedor(elegir(SETS, azar)),
                    delGanador(elegir(SETS, azar)),
                  ]
                : [delGanador(elegir(SETS, azar)), delGanador(elegir(SETS, azar))],
          };
  const r = resultadoDeEntrada(entrada);
  if (!('tipo' in r)) throw new Error(`Resultado de demo inválido: ${r.message}`);
  return r;
}

type Fase = 'FINALIZADO' | 'EN_JUEGO' | 'INSCRIPCION_ABIERTA';

export function datosDemo(
  duenoId: string,
  ahora: Date,
  al: Aleatorio,
  semilla = SEMILLA_DEMO,
): DatosDemo {
  const azar = azarCon(semilla);
  const hoy = aIsoArgentina(ahora).slice(0, 10);
  const a = (dias: number, hora: string): Date =>
    desdeHoraArgentina(new Date(Date.parse(hoy) + dias * DIA).toISOString().slice(0, 10), hora);

  const d: DatosDemo = {
    complejos: [],
    canchas: [],
    circuitos: [],
    jugadores: [],
    torneos: [],
    torneoCanchas: [],
    jornadas: [],
    zonas: [],
    parejas: [],
    parejaJugadores: [],
    partidos: [],
    sets: [],
    puntajes: [],
    cambiosCategoria: [],
  };
  const complejos = COMPLEJOS.map((c) => ({ id: al.id(), duenoId, ...c }));
  const canchas = complejos.flatMap((c) =>
    [1, 2, 3, 4].map((n) => ({ id: al.id(), complejoId: c.id, nombre: `Cancha ${n}` })),
  );
  const jugadores = listado(duenoId, azar, al);
  d.complejos = complejos;
  d.canchas = canchas;
  d.jugadores = jugadores;

  // Primero se arma todo lo que tiene fixture, en este orden: los finalizados antes que los que
  // están en juego, cada uno con los anteriores como partidos fijos (SDD 4.6).
  const porArmar: { leido: TorneoLeido; fase: Fase; c: CircuitoDemo }[] = [];
  for (const c of CIRCUITOS) {
    const circuitoId = al.id();
    d.circuitos.push({
      id: circuitoId,
      duenoId,
      nombre: c.nombre,
      slug: `${slugDe(c.nombre)}-${al.sufijo()}`,
      tipo: c.tipo,
      tipoCategoria: c.tipoCategoria,
      valorCategoria: c.valorCategoria,
      creadoEn: a(c.diaFinalizado - 30, '10:00'),
    });
    const fases: [Fase, number, number][] = [
      // fase, primer día de juego, parejas
      ['FINALIZADO', c.diaFinalizado, 16],
      ['EN_JUEGO', -1, 16],
      ['INSCRIPCION_ABIERTA', 9, 10],
    ];
    fases.forEach(([fase, dia, cantidad], i) => {
      const id = al.id();
      const tipo = c.tipo;
      const jornadas =
        fase === 'EN_JUEGO'
          ? [
              { inicio: a(-1, '10:00'), fin: a(-1, '23:30') },
              { inicio: a(0, '10:00'), fin: a(0, '23:30') },
            ]
          : [
              { inicio: a(dia, '14:00'), fin: a(dia, '23:30') },
              { inicio: a(dia + 1, '10:00'), fin: a(dia + 1, '20:00') },
            ];
      const cierre = fase === 'INSCRIPCION_ABIERTA' ? a(7, '20:00') : a(dia - 2, '20:00');
      const desde = fase === 'INSCRIPCION_ABIERTA' ? a(-6, '09:00') : a(dia - 12, '09:00');
      d.torneos.push({
        id,
        circuitoId,
        complejoId: complejos[c.sede].id,
        nombre: `${NOMBRES_TORNEO[i]} ${TIPO_TEXTO[tipo]}`,
        tipo,
        estado: fase,
        cupoParejas: 16,
        inscripcionCierraEn: cierre,
        codigoPublico: al.codigo(),
        finalizadoEn: fase === 'FINALIZADO' ? a(dia + 1, '21:00') : null,
        creadoEn: a(dia - 15, '10:00'),
      });
      const propias = c.canchas.map((k) => canchas[k]);
      d.torneoCanchas.push(...propias.map((x) => ({ torneoId: id, canchaId: x.id })));
      d.jornadas.push(...jornadas.map((j) => ({ ...j, torneoId: id })));

      const parejas = formarParejas(jugadores, c, tipo, cantidad, azar).map((js, k) => ({
        id: al.id(),
        js,
        // En la abierta, las primeras 6 confirmadas y el resto anotadas.
        estado: fase !== 'INSCRIPCION_ABIERTA' || k < 6 ? 'CONFIRMADA' : 'ANOTADA',
        origen: k % 3 === 0 ? 'MANUAL' : 'LINK',
        inscriptaEn: new Date(desde.getTime() + k * 7 * 3_600_000),
      }));
      parejas.forEach((p, k) => {
        d.parejas.push({
          id: p.id,
          torneoId: id,
          origen: p.origen as 'MANUAL' | 'LINK',
          estado: p.estado as 'CONFIRMADA' | 'ANOTADA',
          inscriptaEn: p.inscriptaEn,
        });
        const pago =
          fase === 'FINALIZADO' ||
          (fase === 'EN_JUEGO' ? k % 4 !== 3 : p.estado === 'CONFIRMADA' && k % 2 === 0);
        d.parejaJugadores.push(
          ...p.js.map((j, n) => ({
            parejaId: p.id,
            jugadorId: j.id,
            torneoId: id,
            posicion: n + 1,
            pago,
          })),
        );
      });
      if (fase === 'INSCRIPCION_ABIERTA') return;
      porArmar.push({
        fase,
        c,
        leido: {
          id,
          nombre: `${NOMBRES_TORNEO[i]} ${TIPO_TEXTO[tipo]}`,
          estado: 'INSCRIPCION_CERRADA',
          circuitoId,
          tipo,
          complejoId: complejos[c.sede].id,
          canchas: propias.map((x) => ({ id: x.id, complejoId: x.complejoId })),
          jornadas,
          parejas: parejas.map((p) => ({
            id: p.id,
            estado: 'CONFIRMADA',
            zonaId: null,
            jugadorIds: p.js.map((j) => j.id),
          })),
          zonas: [],
          partidos: [],
        },
      });
    });
  }
  porArmar.sort((x, y) => (x.fase === y.fase ? 0 : x.fase === 'FINALIZADO' ? -1 : 1));

  const armados: TorneoLeido[] = [];
  const ranking: PuntosRanking[] = [];
  const campeones = new Map<number, string>(); // día en que terminó -> un campeón
  for (const { leido, fase, c } of porArmar) {
    const plan = planificar(
      leido.id,
      [...armados, leido],
      ranking,
      Math.floor(azar() * 2 ** 31),
      al.id,
    );
    const nuevo = plan.nuevos[0];
    const horario = new Map(plan.horarios.map((h) => [h.id, h]));
    const zonas: ZonaEstado[] = nuevo.zonas.map((z) => ({
      id: z.id,
      parejas: nuevo.parejas
        .filter((p) => p.zonaId === z.id)
        .sort((x, y) => x.ordenEnZona - y.ordenEnZona)
        .map((p) => ({ id: p.id, sorteo: p.sorteo })),
    }));

    // Resultados en orden de número, como los cargaría el dueño, propagando cada uno.
    let partidos: PartidoEstado[] = nuevo.partidos.map((p) => ({ ...p, resultado: null }));
    const cargar = fase === 'FINALIZADO' ? partidos.length : c.cargadosEnJuego;
    for (let n = 0; n < cargar; n++) {
      const p = partidos.find((x) => !x.resultado && x.pareja1Id && x.pareja2Id);
      if (!p) break;
      p.resultado = resultadoAlAzar(
        azar,
        fase === 'FINALIZADO' ? c.especiales.get(p.numero) : undefined,
      );
      partidos = propagar(zonas, partidos, new Set()).partidos;
    }

    d.zonas.push(...nuevo.zonas.map((z) => ({ ...z, torneoId: leido.id })));
    const torneo = d.parejas.filter((p) => p.torneoId === leido.id);
    for (const p of nuevo.parejas) {
      Object.assign(
        torneo.find((x) => x.id === p.id)!,
        {
          zonaId: p.zonaId,
          ordenEnZona: p.ordenEnZona,
          sorteo: p.sorteo,
        },
      );
    }
    const conHorario = partidos.map((p) => ({
      ...p,
      canchaId: horario.get(p.id)?.canchaId ?? null,
      inicio: horario.get(p.id)?.inicio ?? null,
    }));
    for (const { resultado, ...p } of conHorario) {
      d.partidos.push({
        ...p,
        torneoId: leido.id,
        resultado: resultado?.tipo ?? null,
        ganador: resultado?.ganador ?? null,
      });
      d.sets.push(
        ...(resultado?.sets ?? []).map((s, i) => ({ partidoId: p.id, numero: i + 1, ...s })),
      );
    }
    armados.push({
      ...leido,
      estado: fase,
      zonas: nuevo.zonas,
      parejas: leido.parejas.map((p) => ({
        ...p,
        zonaId: nuevo.parejas.find((x) => x.id === p.id)!.zonaId,
      })),
      partidos: conHorario,
    });

    if (fase !== 'FINALIZADO') continue;
    // CU-14: año del último día de juego.
    const ultimo = leido.jornadas.reduce((x, j) => (j.inicio > x ? j.inicio : x), new Date(0));
    const anio = Number(aIsoArgentina(ultimo).slice(0, 4));
    for (const x of puntajes(zonas, partidos)) {
      for (const jugadorId of leido.parejas.find((p) => p.id === x.parejaId)!.jugadorIds) {
        d.puntajes.push({
          torneoId: leido.id,
          jugadorId,
          anio,
          instancia: x.instancia,
          puntos: x.puntos,
        });
        if (x.instancia === 'CAMPEON' && !campeones.has(c.diaFinalizado)) {
          campeones.set(c.diaFinalizado, jugadorId);
        }
        ranking.push({
          circuitoId: leido.circuitoId,
          tipo: leido.tipo,
          anio,
          jugadorId,
          puntos: x.puntos,
        });
      }
    }
  }

  // Un campeón por circuito sube de categoría días después de que terminó su torneo: el ranking
  // lo muestra como ascendido. Va al final para que las parejas ya armadas queden como estaban.
  for (const [dia, jugadorId] of campeones) {
    const j = jugadores.find((x) => x.id === jugadorId)!;
    if (j.categoria <= 1) continue;
    d.cambiosCategoria.push({
      jugadorId,
      categoriaAnterior: j.categoria,
      categoriaNueva: j.categoria - 1,
      cambiadaPor: duenoId,
      cambiadaEn: a(dia + 3, '12:00'),
    });
    j.categoria -= 1;
  }
  return d;
}

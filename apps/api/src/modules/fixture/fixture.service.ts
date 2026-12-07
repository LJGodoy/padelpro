import { randomInt } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  aIsoArgentina,
  desdeHoraArgentina,
  MINUTOS_POR_PARTIDO,
  type AgendaFiltro,
  type Aviso,
  type EstadoPareja,
  type Fixture,
  type Intercambio,
  type MoverPartido,
  type ParejaPublica,
  type PartidoAgenda,
  type PartidoMovido,
  type ResultadoEntrada,
  type Torneo,
} from '@padelpro/shared';
import { ErrorApi } from '../../common/error-api';
import { grupoQueSeProgramaJunto } from '../../reglas/turnos';
import { CircuitosService } from '../circuitos/circuitos.service';
import { ComplejosService } from '../complejos/complejos.service';
import { TorneosService } from '../torneos/torneos.service';
import { origenes, superpuestos } from './armado';
import {
  posiciones,
  propagar,
  puntajes,
  resultadoDeEntrada,
  type PartidoEstado,
  type ZonaEstado,
} from './avance';
import { aEstado, FixtureRepositorio, type FixtureFila, type Juego } from './fixture.repositorio';
import { cuentanParaElGrupo, planificar } from './programacion';

const DURACION = MINUTOS_POR_PARTIDO * 60_000;

const noEncontrado = (que: string): ErrorApi =>
  new ErrorApi('NO_ENCONTRADO', `No encontramos ${que}.`);
const estadoInvalido = (mensaje: string): ErrorApi => new ErrorApi('ESTADO_INVALIDO', mensaje);

type ConNombres = { id: string; jugadores: { jugador: { nombre: string; apellido: string } }[] };
const aPublica = (p: ConNombres): ParejaPublica => ({
  id: p.id,
  jugadores: p.jugadores.map((j) => ({ nombre: j.jugador.nombre, apellido: j.jugador.apellido })),
});

const zonasDe = (zonas: { id: string }[], parejas: Juego['parejas']): ZonaEstado[] =>
  zonas.map((z) => ({
    id: z.id,
    parejas: parejas
      .filter((p) => p.zonaId === z.id)
      .sort((a, b) => (a.ordenEnZona ?? 0) - (b.ordenEnZona ?? 0))
      .map((p) => ({ id: p.id, sorteo: p.sorteo ?? 0 })),
  }));

const retiradasDe = (parejas: Juego['parejas']): Set<string> =>
  new Set(parejas.filter((p) => p.estado === 'RETIRADA').map((p) => p.id));

const RONDAS: Record<string, string> = {
  DIECISEISAVOS: '16avos de final',
  OCTAVOS: 'octavos de final',
  CUARTOS: 'cuartos de final',
  SEMIFINAL: 'semifinal',
  FINAL: 'final',
};

// Detalle de RESULTADOS_AFECTADOS: un elemento por resultado que se borraría.
function afectados(juego: Juego, ids: string[]): ErrorApi {
  const details = juego.partidos
    .filter((p) => ids.includes(p.id))
    .map((p) => {
      const donde = p.zonaId
        ? `zona ${juego.zonas.find((z) => z.id === p.zonaId)?.letra}`
        : RONDAS[p.ronda!];
      const marcador =
        p.resultado!.tipo === 'WO'
          ? 'W.O.'
          : p.resultado!.sets.map((s) => `${s.games1}-${s.games2}`).join(' ');
      return { field: p.id, message: `Partido ${p.numero} (${donde}): ${marcador}` };
    });
  return new ErrorApi(
    'RESULTADOS_AFECTADOS',
    details.length === 1
      ? 'La corrección borra 1 resultado posterior. Confirmá para seguir.'
      : `La corrección borra ${details.length} resultados posteriores. Confirmá para seguir.`,
    details,
  );
}

@Injectable()
export class FixtureService {
  constructor(
    private readonly repo: FixtureRepositorio,
    private readonly torneos: TorneosService,
    private readonly circuitos: CircuitosService,
    private readonly complejos: ComplejosService,
  ) {}

  // CU-12 paso 3. Sin fixture armado responde las listas vacías.
  async ver(duenoId: string, torneoId: string, ahora = new Date()): Promise<Fixture> {
    await this.delDueno(duenoId, torneoId);
    const f = await this.repo.leer(torneoId);
    return {
      ...this.zonasYPartidos(f),
      avisos: await this.avisos(duenoId, f),
      desactualizado: f.zonas.length > 0 && f.desactualizado,
      torneosAfectados: await this.afectados(duenoId, torneoId, ahora),
      canchas: f.canchas
        .map(({ cancha: c }) => ({ id: c.id, nombre: c.nombre, complejo: c.complejo.nombre }))
        .sort((a, b) => a.complejo.localeCompare(b.complejo) || a.nombre.localeCompare(b.nombre)),
    };
  }

  // P-12: lo mismo que ve el dueño en zonas y partidos; avisos, canchas y torneos afectados son
  // cosa de quien organiza. Sin chequeo de dueño: quien llama ya validó el código público.
  async verPublico(torneoId: string): Promise<Fixture> {
    const f = await this.repo.leer(torneoId);
    return {
      ...this.zonasYPartidos(f),
      avisos: [],
      desactualizado: false,
      torneosAfectados: [],
      canchas: [],
    };
  }

  // CU-12 pasos 1 y 2 (SDD 4.6). Sortea de nuevo y reemplaza el fixture anterior.
  async armar(duenoId: string, torneoId: string, ahora = new Date()): Promise<Fixture> {
    await this.delDueno(duenoId, torneoId);
    const plan = await this.repo.armar(
      await this.circuitoIds(duenoId),
      torneoId,
      (torneos, ranking) => planificar(torneoId, torneos, ranking, randomInt(2 ** 31)),
      (t) => this.torneos.estadoAlDia(t, ahora),
    );
    const fixture = await this.ver(duenoId, torneoId, ahora);
    return { ...fixture, avisos: plan.avisos, torneosAfectados: plan.torneosAfectados };
  }

  // RF-34: solo antes de que empiece el torneo.
  async intercambiar(
    duenoId: string,
    torneoId: string,
    { pareja1Id, pareja2Id }: Intercambio,
    ahora = new Date(),
  ): Promise<Fixture> {
    await this.delDueno(duenoId, torneoId);
    await this.repo.intercambiar(torneoId, [pareja1Id, pareja2Id], (t, parejas) => {
      if (parejas.length < 2) throw noEncontrado('esa pareja');
      this.torneos.controlarAntesDeEmpezar(t, ahora);
      if (parejas.some((p) => p.zonaId === null)) {
        throw estadoInvalido('Las dos parejas tienen que estar en el fixture.');
      }
    });
    return this.ver(duenoId, torneoId, ahora);
  }

  // RF-34: en cualquier momento antes de finalizar. Superponerse se permite, con aviso.
  async mover(
    duenoId: string,
    partidoId: string,
    cambios: MoverPartido,
    ahora = new Date(),
  ): Promise<PartidoMovido> {
    const torneoId = await this.repo.torneoDePartido(partidoId);
    if (!torneoId || !(await this.torneos.esDelDueno(duenoId, torneoId))) {
      throw noEncontrado('ese partido');
    }
    await this.repo.mover(torneoId, partidoId, (t, actual) => {
      const estado = this.torneos.estadoAlDia(t, ahora);
      if (estado === 'FINALIZADO' || estado === 'CANCELADO') {
        throw estadoInvalido('No se pueden mover partidos de un torneo finalizado o cancelado.');
      }
      const canchaId = cambios.canchaId ?? actual.canchaId;
      const inicio = cambios.inicio ? new Date(cambios.inicio) : actual.inicio;
      if (!canchaId || !t.canchaIds.includes(canchaId)) {
        throw new ErrorApi('VALIDACION', 'Hay datos que faltan o no son válidos.', [
          { field: 'canchaId', message: 'Elegí una de las canchas del torneo.' },
        ]);
      }
      if (!inicio) {
        throw new ErrorApi('VALIDACION', 'Hay datos que faltan o no son válidos.', [
          { field: 'inicio', message: 'Indicá el horario.' },
        ]);
      }
      return { canchaId, inicio };
    });
    const f = await this.repo.leer(torneoId);
    const partido = this.partidos(f).find((p) => p.id === partidoId)!;
    const inicio = new Date(partido.inicio!);
    const todos = await this.repo.ubicados(
      await this.circuitoIds(duenoId),
      new Date(inicio.getTime() - DURACION),
      new Date(inicio.getTime() + DURACION),
    );
    const avisos: Aviso[] = superpuestos(
      todos.filter((u) => u.id === partidoId),
      todos,
    ).length
      ? [
          {
            codigo: 'PARTIDOS_SUPERPUESTOS',
            mensaje:
              'El partido se superpone con otro en la misma cancha o de los mismos jugadores.',
          },
        ]
      : [];
    return { partido, avisos };
  }

  // CU-12 paso 4: necesita el fixture armado con todas las parejas confirmadas.
  async iniciar(duenoId: string, torneoId: string, ahora = new Date()): Promise<Torneo> {
    await this.delDueno(duenoId, torneoId);
    await this.repo.iniciar(torneoId, (t, fixture) => {
      const estado = this.torneos.estadoAlIniciar(t, ahora);
      if (!fixture.armado) throw estadoInvalido('Armá el fixture antes de iniciar el torneo.');
      if (fixture.desactualizado) {
        throw estadoInvalido(
          'Cambiaron las parejas confirmadas: volvé a armar el fixture para iniciar el torneo.',
        );
      }
      return estado;
    });
    return this.torneos.ver(duenoId, torneoId, ahora);
  }

  // CU-13 (RF-25, RF-26, SDD 4.3 y 4.7): con el torneo en juego. Si la corrección borra resultados
  // posteriores, responde RESULTADOS_AFECTADOS hasta que llega confirmarBorrado.
  async cargarResultado(
    duenoId: string,
    partidoId: string,
    entrada: ResultadoEntrada,
    ahora = new Date(),
  ): Promise<Fixture> {
    const torneoId = await this.repo.torneoDePartido(partidoId);
    if (!torneoId || !(await this.torneos.esDelDueno(duenoId, torneoId))) {
      throw noEncontrado('ese partido');
    }
    const resultado = resultadoDeEntrada(entrada);
    if (!('tipo' in resultado)) {
      throw new ErrorApi('VALIDACION', 'Revisá el resultado.', [resultado]);
    }
    const { antes, despues } = await this.repo.actualizarJuego(torneoId, (t, juego) => {
      if (this.torneos.estadoAlDia(t, ahora) !== 'EN_JUEGO') {
        throw estadoInvalido('Los resultados se cargan con el torneo en juego.');
      }
      const actual = juego.partidos.find((p) => p.id === partidoId)!;
      if (!actual.pareja1Id || !actual.pareja2Id) {
        throw estadoInvalido('Todavía no se sabe quién juega este partido.');
      }
      const r = propagar(
        zonasDe(juego.zonas, juego.parejas),
        juego.partidos.map((p) => (p.id === partidoId ? { ...p, resultado } : p)),
        retiradasDe(juego.parejas),
      );
      if (r.borrados.length > 0 && !entrada.confirmarBorrado) throw afectados(juego, r.borrados);
      return { partidos: r.partidos };
    });
    const fixture = await this.ver(duenoId, torneoId, ahora);
    const superpuesto = await this.superpuestosNuevos(duenoId, torneoId, antes, despues);
    if (superpuesto.length === 0) return fixture;
    const numeros = despues.filter((p) => superpuesto.includes(p.id)).map((p) => p.numero);
    return {
      ...fixture,
      avisos: [
        {
          codigo: 'PARTIDOS_SUPERPUESTOS',
          mensaje: `Ya se sabe quién juega ${numeros.length === 1 ? 'el partido' : 'los partidos'} ${numeros.join(', ')}: un jugador tiene otro partido a la misma hora, o la cancha está ocupada.`,
        },
        ...fixture.avisos.filter((a) => a.codigo !== 'PARTIDOS_SUPERPUESTOS'),
      ],
    };
  }

  // CU-10 con el torneo empezado (SDD 4.7): la pareja queda retirada y pierde por W.O. lo que le
  // queda. Una anotada solo se anula. Repetirla no cambia nada (EC-28).
  async retirar(torneoId: string, parejaId: string, ahora = new Date()): Promise<void> {
    await this.repo.actualizarJuego(torneoId, (t, juego) => {
      if (this.torneos.estadoAlDia(t, ahora) !== 'EN_JUEGO') {
        throw estadoInvalido('Con el torneo finalizado o cancelado no se dan de baja parejas.');
      }
      const pareja = juego.parejas.find((p) => p.id === parejaId)!;
      const estado: EstadoPareja =
        pareja.estado === 'CONFIRMADA' || pareja.estado === 'RETIRADA' ? 'RETIRADA' : 'ANULADA';
      const parejas = juego.parejas.map((p) => (p.id === parejaId ? { ...p, estado } : p));
      return {
        pareja: { id: parejaId, estado },
        partidos: propagar(zonasDe(juego.zonas, parejas), juego.partidos, retiradasDe(parejas))
          .partidos,
      };
    });
  }

  // CU-14 (SDD 4.8, ADR-13): con todos los resultados, guarda los puntos con el año del último día
  // de juego y pasa el torneo a finalizado.
  async finalizar(duenoId: string, torneoId: string, ahora = new Date()): Promise<Torneo> {
    await this.delDueno(duenoId, torneoId);
    await this.repo.actualizarJuego(torneoId, (t, juego) => {
      const estado = this.torneos.estadoAlFinalizar(t, ahora);
      const faltan = juego.partidos.filter((p) => !p.resultado);
      if (faltan.length > 0) {
        throw new ErrorApi(
          'ESTADO_INVALIDO',
          faltan.length === 1
            ? 'Falta cargar 1 resultado para finalizar el torneo.'
            : `Faltan cargar ${faltan.length} resultados para finalizar el torneo.`,
          faltan.map((p) => ({
            field: p.id,
            message: `Falta el resultado del partido ${p.numero}.`,
          })),
        );
      }
      const ultimo = juego.jornadas.reduce((a, j) => (j > a ? j : a), new Date(0));
      const anio = Number(aIsoArgentina(ultimo).slice(0, 4));
      return {
        estado,
        puntajes: puntajes(zonasDe(juego.zonas, juego.parejas), juego.partidos).flatMap((x) =>
          juego.parejas
            .find((p) => p.id === x.parejaId)!
            .jugadorIds.map((jugadorId) => ({
              jugadorId,
              anio,
              instancia: x.instancia,
              puntos: x.puntos,
            })),
        ),
      };
    });
    return this.torneos.ver(duenoId, torneoId, ahora);
  }

  // RF-38: un complejo del dueño, de 6:00 a 6:00 (hora argentina), por horario y cancha.
  async agenda(
    duenoId: string,
    { complejoId, fecha }: AgendaFiltro,
    ahora = new Date(),
  ): Promise<PartidoAgenda[]> {
    if (!(await this.complejos.listar(duenoId)).some((c) => c.id === complejoId)) {
      throw noEncontrado('ese complejo');
    }
    const desde = desdeHoraArgentina(fecha, '06:00');
    const siguiente = new Date(Date.parse(fecha) + 86_400_000).toISOString().slice(0, 10);
    const { ids, torneos } = await this.repo.agenda(
      await this.circuitoIds(duenoId),
      complejoId,
      desde,
      desdeHoraArgentina(siguiente, '06:00'),
    );
    const porId = new Map(
      torneos.flatMap((t) => {
        const torneo = { id: t.id, nombre: t.nombre, estado: this.torneos.estadoAlDia(t, ahora) };
        return this.partidos(t).map((partido) => [partido.id, { torneo, partido }] as const);
      }),
    );
    return ids.map((id) => porId.get(id)!);
  }

  // Partidos que recién tienen las dos parejas y se pisan con otro (también de otro torneo).
  private async superpuestosNuevos(
    duenoId: string,
    torneoId: string,
    antes: PartidoEstado[],
    despues: PartidoEstado[],
  ): Promise<string[]> {
    const definidos = new Set(
      despues
        .filter((p) => {
          const a = antes.find((x) => x.id === p.id)!;
          return p.pareja1Id && p.pareja2Id && (!a.pareja1Id || !a.pareja2Id);
        })
        .map((p) => p.id),
    );
    if (definidos.size === 0) return [];
    const inicios = (await this.repo.leer(torneoId)).partidos.flatMap((p) =>
      definidos.has(p.id) && p.inicio ? [p.inicio.getTime()] : [],
    );
    if (inicios.length === 0) return [];
    const todos = await this.repo.ubicados(
      await this.circuitoIds(duenoId),
      new Date(Math.min(...inicios) - DURACION),
      new Date(Math.max(...inicios) + DURACION),
    );
    return superpuestos(
      todos.filter((u) => definidos.has(u.id)),
      todos,
    );
  }

  private zonasYPartidos(f: FixtureFila): Pick<Fixture, 'zonas' | 'partidos'> {
    const tablas = posiciones(
      f.zonas.map((z) => ({
        id: z.id,
        parejas: z.parejas.map((p) => ({ id: p.id, sorteo: p.sorteo ?? 0 })),
      })),
      f.partidos.map(aEstado),
    );
    return {
      zonas: f.zonas.map((z, i) => ({
        letra: z.letra,
        posiciones: tablas[i].map((fila, k) => ({
          puesto: k + 1,
          pareja: aPublica(z.parejas.find((p) => p.id === fila.id)!),
          puntos: fila.puntos,
          diferenciaSets: fila.difSets,
          diferenciaGames: fila.difGames,
          gamesAFavor: fila.gamesFavor,
          clasifica: fila.clasifica,
        })),
      })),
      partidos: this.partidos(f),
    };
  }

  private partidos(f: FixtureFila): Fixture['partidos'] {
    const textos = origenes(f.partidos, f.zonas.length);
    return f.partidos.map((p) => {
      const [origen1, origen2] = textos.get(p.id) ?? [null, null];
      return {
        id: p.id,
        numero: p.numero,
        zona: p.zona?.letra ?? null,
        ronda: p.ronda,
        pareja1: p.pareja1 && aPublica(p.pareja1),
        pareja2: p.pareja2 && aPublica(p.pareja2),
        origen1,
        origen2,
        complejo: p.cancha?.complejo.nombre ?? null,
        cancha: p.cancha?.nombre ?? null,
        canchaId: p.canchaId,
        inicio: p.inicio && aIsoArgentina(p.inicio),
        resultado: p.resultado,
        ganador: p.ganador,
        sets: p.sets,
      };
    });
  }

  // Lo que se puede ver sin volver a calcular los horarios: sin horario, fuera de la sede principal
  // y superpuestos. shortcut: PARTIDOS_NO_SEGUIDOS solo lo informa el armado; agregarlo si el dueño
  // lo necesita después de mover partidos.
  private async avisos(duenoId: string, f: FixtureFila): Promise<Aviso[]> {
    const avisos: Aviso[] = [];
    const sinHorario = f.partidos.filter((p) => !p.inicio).length;
    if (sinHorario > 0) {
      avisos.push({
        codigo: 'TURNOS_INSUFICIENTES',
        mensaje:
          sinHorario === 1
            ? 'Los turnos no alcanzan: 1 partido quedó sin horario.'
            : `Los turnos no alcanzan: ${sinHorario} partidos quedaron sin horario.`,
      });
    }
    const fuera = f.partidos.filter(
      (p) =>
        (p.ronda === 'SEMIFINAL' || p.ronda === 'FINAL') &&
        p.cancha &&
        p.cancha.complejo.id !== f.complejoId,
    ).length;
    if (fuera > 0) {
      avisos.push({
        codigo: 'FUERA_DE_SEDE',
        mensaje:
          fuera === 1
            ? '1 partido de semifinal o final va fuera de la sede principal.'
            : `${fuera} partidos de semifinal o final van fuera de la sede principal.`,
      });
    }
    const inicios = f.partidos.flatMap((p) => (p.inicio ? [p.inicio.getTime()] : []));
    if (inicios.length > 0) {
      const todos = await this.repo.ubicados(
        await this.circuitoIds(duenoId),
        new Date(Math.min(...inicios) - DURACION),
        new Date(Math.max(...inicios) + DURACION),
      );
      const propios = new Set(f.partidos.map((p) => p.id));
      const n = superpuestos(
        todos.filter((u) => propios.has(u.id)),
        todos,
      ).length;
      if (n > 0) {
        avisos.push({
          codigo: 'PARTIDOS_SUPERPUESTOS',
          mensaje:
            n === 1
              ? '1 partido se superpone con otro en la misma cancha o de los mismos jugadores.'
              : `${n} partidos se superponen con otros en la misma cancha o de los mismos jugadores.`,
        });
      }
    }
    return avisos;
  }

  // Los que se programan junto con este y cambiarían de horario al volver a armarlo (SDD 4.6).
  private async afectados(
    duenoId: string,
    torneoId: string,
    ahora: Date,
  ): Promise<Fixture['torneosAfectados']> {
    const torneos = (await this.torneos.listar(duenoId, {}, ahora)).filter(
      (t) => t.id === torneoId || cuentanParaElGrupo.includes(t.estado),
    );
    const propio = torneos.find((t) => t.id === torneoId);
    if (!propio || propio.estado === 'EN_JUEGO') return [];
    return grupoQueSeProgramaJunto(
      torneoId,
      torneos.map((t) => ({
        ...t,
        jornadas: t.jornadas.map((j) => ({ inicio: new Date(j.inicio), fin: new Date(j.fin) })),
      })),
    )
      .filter((t) => t.id !== torneoId && t.estado !== 'EN_JUEGO')
      .map((t) => ({ id: t.id, nombre: t.nombre }));
  }

  private async circuitoIds(duenoId: string): Promise<string[]> {
    return (await this.circuitos.listar(duenoId)).map((c) => c.id);
  }

  private async delDueno(duenoId: string, torneoId: string): Promise<void> {
    if (!(await this.torneos.esDelDueno(duenoId, torneoId))) throw noEncontrado('ese torneo');
  }
}

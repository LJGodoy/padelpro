import { randomInt } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  aIsoArgentina,
  MINUTOS_POR_PARTIDO,
  type Aviso,
  type Fixture,
  type Intercambio,
  type MoverPartido,
  type ParejaPublica,
  type PartidoMovido,
  type Torneo,
} from '@padelpro/shared';
import { ErrorApi } from '../../common/error-api';
import { tablaDeZona } from '../../reglas/posiciones';
import { grupoQueSeProgramaJunto } from '../../reglas/turnos';
import { CircuitosService } from '../circuitos/circuitos.service';
import { TorneosService } from '../torneos/torneos.service';
import { origenes, superpuestos } from './armado';
import { FixtureRepositorio, type FixtureFila } from './fixture.repositorio';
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

@Injectable()
export class FixtureService {
  constructor(
    private readonly repo: FixtureRepositorio,
    private readonly torneos: TorneosService,
    private readonly circuitos: CircuitosService,
  ) {}

  // CU-12 paso 3. Sin fixture armado responde las listas vacías.
  async ver(duenoId: string, torneoId: string, ahora = new Date()): Promise<Fixture> {
    await this.delDueno(duenoId, torneoId);
    const f = await this.repo.leer(torneoId);
    const partidos = this.partidos(f);
    return {
      zonas: f.zonas.map((z) => ({
        letra: z.letra,
        // shortcut: posiciones sin resultados (todos en 0, ordenados por sorteo); P-11 pasa los partidos jugados.
        posiciones: tablaDeZona(
          z.parejas.map((p) => ({ id: p.id, sorteo: p.sorteo ?? 0 })),
          [],
        ).map((fila, i) => ({
          puesto: i + 1,
          pareja: aPublica(z.parejas.find((p) => p.id === fila.id)!),
          puntos: fila.puntos,
          diferenciaSets: fila.difSets,
          diferenciaGames: fila.difGames,
          gamesAFavor: fila.gamesFavor,
          clasifica: null,
        })),
      })),
      partidos,
      avisos: await this.avisos(duenoId, f),
      desactualizado: f.zonas.length > 0 && f.desactualizado,
      torneosAfectados: await this.afectados(duenoId, torneoId, ahora),
      canchas: f.canchas
        .map(({ cancha: c }) => ({ id: c.id, nombre: c.nombre, complejo: c.complejo.nombre }))
        .sort((a, b) => a.complejo.localeCompare(b.complejo) || a.nombre.localeCompare(b.nombre)),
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

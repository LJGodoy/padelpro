import { Injectable } from '@nestjs/common';
import type { EstadoPareja, EstadoTorneo } from '@padelpro/shared';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../common/prisma.service';
import type { Instancia } from '../../reglas/puntos';
import type { Ubicado } from './armado';
import type { PartidoEstado, ResultadoGuardado } from './avance';
import {
  cuentanParaElGrupo,
  type Plan,
  type PuntosRanking,
  type TorneoLeido,
} from './programacion';

type Tx = Prisma.TransactionClient;
interface TorneoEstado {
  estado: EstadoTorneo;
  inscripcionCierraEn: Date;
}

const camposPartido = {
  id: true,
  numero: true,
  zonaId: true,
  ronda: true,
  pareja1Id: true,
  pareja2Id: true,
  ganadorPasaAId: true,
  ganadorLado: true,
  perdedorPasaAId: true,
  perdedorLado: true,
  canchaId: true,
  inicio: true,
} satisfies Prisma.PartidoSelect;

const camposProgramacion = {
  id: true,
  nombre: true,
  estado: true,
  inscripcionCierraEn: true,
  circuitoId: true,
  tipo: true,
  complejoId: true,
  canchas: { select: { canchaId: true, cancha: { select: { complejoId: true } } } },
  jornadas: { select: { inicio: true, fin: true }, orderBy: { inicio: 'asc' } },
  parejas: {
    where: { OR: [{ estado: 'CONFIRMADA' }, { zonaId: { not: null } }] },
    select: { id: true, estado: true, zonaId: true, jugadores: { select: { jugadorId: true } } },
    orderBy: [{ inscriptaEn: 'asc' }, { id: 'asc' }],
  },
  zonas: { select: { id: true, letra: true }, orderBy: { letra: 'asc' } },
  partidos: { select: camposPartido, orderBy: { numero: 'asc' } },
} satisfies Prisma.TorneoSelect;

const nombres = {
  select: { jugador: { select: { nombre: true, apellido: true } } },
  orderBy: { posicion: 'asc' },
} as const;
const parejaPublica = { select: { id: true, jugadores: nombres } } as const;

const camposFixture = {
  complejoId: true,
  canchas: {
    select: {
      cancha: { select: { id: true, nombre: true, complejo: { select: { nombre: true } } } },
    },
  },
  zonas: {
    orderBy: { letra: 'asc' },
    select: {
      id: true,
      letra: true,
      parejas: {
        orderBy: { ordenEnZona: 'asc' },
        select: { id: true, sorteo: true, jugadores: nombres },
      },
    },
  },
  partidos: {
    orderBy: { numero: 'asc' },
    select: {
      ...camposPartido,
      resultado: true,
      ganador: true,
      zona: { select: { letra: true } },
      cancha: { select: { nombre: true, complejo: { select: { id: true, nombre: true } } } },
      pareja1: parejaPublica,
      pareja2: parejaPublica,
      sets: { select: { games1: true, games2: true }, orderBy: { numero: 'asc' } },
    },
  },
} satisfies Prisma.TorneoSelect;
export type FixtureFila = Prisma.TorneoGetPayload<{ select: typeof camposFixture }>;

const camposJuego = {
  jornadas: { select: { inicio: true } },
  zonas: { orderBy: { letra: 'asc' }, select: { id: true, letra: true } },
  parejas: {
    select: {
      id: true,
      estado: true,
      zonaId: true,
      ordenEnZona: true,
      sorteo: true,
      jugadores: { select: { jugadorId: true } },
    },
  },
  partidos: {
    orderBy: { numero: 'asc' },
    select: {
      ...camposPartido,
      resultado: true,
      ganador: true,
      sets: { select: { games1: true, games2: true }, orderBy: { numero: 'asc' } },
    },
  },
} satisfies Prisma.TorneoSelect;

// Lo que necesitan los resultados, las bajas y el cierre (P-11), leído con el torneo bloqueado.
export interface Juego {
  jornadas: Date[];
  zonas: { id: string; letra: string }[];
  parejas: {
    id: string;
    estado: EstadoPareja;
    zonaId: string | null;
    ordenEnZona: number | null;
    sorteo: number | null;
    jugadorIds: string[];
  }[];
  partidos: PartidoEstado[];
}
export interface CambiosJuego {
  partidos?: PartidoEstado[];
  pareja?: { id: string; estado: EstadoPareja };
  estado?: EstadoTorneo;
  puntajes?: { jugadorId: string; anio: number; instancia: Instancia; puntos: number }[];
}

type ConResultado = {
  resultado: ResultadoGuardado['tipo'] | null;
  ganador: number | null;
  sets: ResultadoGuardado['sets'];
};
export const aEstado = <T extends ConResultado>(
  p: T,
): Omit<T, 'resultado' | 'ganador' | 'sets'> & { resultado: ResultadoGuardado | null } => {
  const { resultado, ganador, sets, ...resto } = p;
  return {
    ...resto,
    resultado: resultado && { tipo: resultado, ganador: ganador === 2 ? 2 : 1, sets },
  };
};

const mismoPartido = (a: PartidoEstado, b: PartidoEstado): boolean =>
  a.pareja1Id === b.pareja1Id &&
  a.pareja2Id === b.pareja2Id &&
  JSON.stringify(a.resultado) === JSON.stringify(b.resultado);

// Armado con muchos partidos: el cálculo de horarios puede pasar los 5 segundos por defecto.
const TIEMPO_MAXIMO = 60_000;

@Injectable()
export class FixtureRepositorio {
  constructor(private readonly prisma: PrismaService) {}

  async torneoDePartido(id: string): Promise<string | null> {
    const p = await this.prisma.partido.findUnique({ where: { id }, select: { torneoId: true } });
    return p?.torneoId ?? null;
  }

  async leer(torneoId: string): Promise<FixtureFila & { desactualizado: boolean }> {
    const [fila, desactualizado] = await Promise.all([
      this.prisma.torneo.findUniqueOrThrow({ where: { id: torneoId }, select: camposFixture }),
      this.desactualizado(this.prisma, torneoId),
    ]);
    return { ...fila, desactualizado };
  }

  // Cambiaron las confirmadas desde el armado: una confirmada sin zona, o una con zona que ya no
  // está confirmada (las retiradas siguen jugando).
  private async desactualizado(tx: Tx, torneoId: string): Promise<boolean> {
    const n = await tx.pareja.count({
      where: {
        torneoId,
        OR: [
          { estado: 'CONFIRMADA', zonaId: null },
          { zonaId: { not: null }, estado: { notIn: ['CONFIRMADA', 'RETIRADA'] } },
        ],
      },
    });
    return n > 0;
  }

  // SDD 4.6 y EC-31: bloquea todos los torneos del dueño, siempre en el mismo orden (sin abrazos
  // mortales), lee los que cuentan para el grupo y guarda el plan que devuelve decidir.
  // Bloquear de más es más simple que calcular el grupo antes de bloquear y no cuesta nada.
  armar<T>(
    circuitoIds: string[],
    torneoId: string,
    decidir: (torneos: TorneoLeido[], ranking: PuntosRanking[]) => Plan & T,
    efectivo: (t: TorneoEstado) => EstadoTorneo,
  ): Promise<Plan & T> {
    return this.prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM torneos WHERE circuito_id = ANY(${circuitoIds}::uuid[]) ORDER BY id FOR UPDATE`;
        const filas = await tx.torneo.findMany({
          where: {
            circuitoId: { in: circuitoIds },
            OR: [{ id: torneoId }, { estado: { in: [...cuentanParaElGrupo] } }],
          },
          select: camposProgramacion,
        });
        const torneos: TorneoLeido[] = filas.map((f) => ({
          ...f,
          estado: efectivo(f),
          canchas: f.canchas.map((c) => ({ id: c.canchaId, complejoId: c.cancha.complejoId })),
          parejas: f.parejas.map((p) => ({
            ...p,
            jugadorIds: p.jugadores.map((j) => j.jugadorId),
          })),
        }));
        const ranking = await tx.ranking.findMany({
          where: {
            circuitoId: { in: circuitoIds },
            jugadorId: { in: torneos.flatMap((t) => t.parejas.flatMap((p) => p.jugadorIds)) },
          },
          select: { circuitoId: true, tipo: true, anio: true, jugadorId: true, puntos: true },
        });
        const plan = decidir(torneos, ranking);
        for (const n of plan.nuevos) {
          await tx.partido.deleteMany({ where: { torneoId: n.torneoId } });
          await tx.pareja.updateMany({
            where: { torneoId: n.torneoId },
            data: { zonaId: null, ordenEnZona: null, sorteo: null },
          });
          await tx.zona.deleteMany({ where: { torneoId: n.torneoId } });
          await tx.zona.createMany({ data: n.zonas.map((z) => ({ ...z, torneoId: n.torneoId })) });
          await tx.$executeRaw`
            UPDATE parejas p SET zona_id = v.zona_id, orden_en_zona = v.orden, sorteo = v.sorteo
            FROM unnest(${n.parejas.map((p) => p.id)}::uuid[], ${n.parejas.map((p) => p.zonaId)}::uuid[],
                        ${n.parejas.map((p) => p.ordenEnZona)}::int[], ${n.parejas.map((p) => p.sorteo)}::int[])
              AS v(id, zona_id, orden, sorteo)
            WHERE p.id = v.id`;
          await tx.partido.createMany({
            data: n.partidos.map((p) => ({ ...p, torneoId: n.torneoId })),
          });
        }
        // Los sin horario van aparte: un null en el arreglo rompe el formato binario de Postgres.
        const h = plan.horarios.filter((x) => x.canchaId && x.inicio);
        const sinHorario = plan.horarios.filter((x) => !x.canchaId || !x.inicio).map((x) => x.id);
        if (h.length > 0) {
          await tx.$executeRaw`
            UPDATE partidos p SET cancha_id = v.cancha_id, inicio = v.inicio
            FROM unnest(${h.map((x) => x.id)}::uuid[], ${h.map((x) => x.canchaId)}::uuid[],
                        ${h.map((x) => x.inicio?.toISOString())}::timestamptz[])
              AS v(id, cancha_id, inicio)
            WHERE p.id = v.id`;
        }
        if (sinHorario.length > 0) {
          await tx.partido.updateMany({
            where: { id: { in: sinHorario } },
            data: { canchaId: null, inicio: null },
          });
        }
        return plan;
      },
      { timeout: TIEMPO_MAXIMO },
    );
  }

  // CU-12: con el torneo bloqueado (ADR-11), así no cambian las parejas ni el fixture mientras tanto.
  iniciar(
    torneoId: string,
    decidir: (
      t: TorneoEstado,
      fixture: { armado: boolean; desactualizado: boolean },
    ) => EstadoTorneo,
  ): Promise<void> {
    return this.prisma.$transaction(async (tx) => {
      const t = await this.bloquear(tx, torneoId);
      const armado = (await tx.zona.count({ where: { torneoId } })) > 0;
      const estado = decidir(t, {
        armado,
        desactualizado: await this.desactualizado(tx, torneoId),
      });
      await tx.torneo.update({ where: { id: torneoId }, data: { estado } });
    });
  }

  // RF-34: cada pareja toma la zona, el orden y los partidos de la otra.
  intercambiar(
    torneoId: string,
    ids: [string, string],
    controlar: (t: TorneoEstado, parejas: { id: string; zonaId: string | null }[]) => void,
  ): Promise<void> {
    const [a, b] = ids;
    return this.prisma.$transaction(async (tx) => {
      const t = await this.bloquear(tx, torneoId);
      const parejas = await tx.pareja.findMany({
        where: { torneoId, id: { in: ids } },
        select: { id: true, zonaId: true, ordenEnZona: true },
      });
      controlar(t, parejas);
      const [pa, pb] = ids.map((id) => parejas.find((p) => p.id === id)!);
      // Sin zona por un momento: UNIQUE (zona_id, orden_en_zona).
      await tx.pareja.update({ where: { id: a }, data: { zonaId: null, ordenEnZona: null } });
      await tx.pareja.update({
        where: { id: b },
        data: { zonaId: pa.zonaId, ordenEnZona: pa.ordenEnZona },
      });
      await tx.pareja.update({
        where: { id: a },
        data: { zonaId: pb.zonaId, ordenEnZona: pb.ordenEnZona },
      });
      await tx.$executeRaw`
        UPDATE partidos SET
          pareja1_id = CASE pareja1_id WHEN ${a}::uuid THEN ${b}::uuid WHEN ${b}::uuid THEN ${a}::uuid ELSE pareja1_id END,
          pareja2_id = CASE pareja2_id WHEN ${a}::uuid THEN ${b}::uuid WHEN ${b}::uuid THEN ${a}::uuid ELSE pareja2_id END
        WHERE torneo_id = ${torneoId}::uuid
          AND (pareja1_id IN (${a}::uuid, ${b}::uuid) OR pareja2_id IN (${a}::uuid, ${b}::uuid))`;
    });
  }

  // RF-34: cambia cancha u horario, con el torneo bloqueado.
  mover(
    torneoId: string,
    partidoId: string,
    decidir: (
      t: TorneoEstado & { canchaIds: string[] },
      actual: { canchaId: string | null; inicio: Date | null },
    ) => { canchaId: string; inicio: Date },
  ): Promise<void> {
    return this.prisma.$transaction(async (tx) => {
      const t = await this.bloquear(tx, torneoId);
      const canchas = await tx.torneoCancha.findMany({
        where: { torneoId },
        select: { canchaId: true },
      });
      const actual = await tx.partido.findUniqueOrThrow({
        where: { id: partidoId },
        select: { canchaId: true, inicio: true },
      });
      const data = decidir({ ...t, canchaIds: canchas.map((c) => c.canchaId) }, actual);
      await tx.partido.update({ where: { id: partidoId }, data });
    });
  }

  // P-11 (EC-31): con el torneo bloqueado, lee el juego, decide y guarda solo lo que cambió.
  // Devuelve los partidos de antes y de después.
  actualizarJuego(
    torneoId: string,
    decidir: (t: TorneoEstado, juego: Juego) => CambiosJuego,
  ): Promise<{ antes: PartidoEstado[]; despues: PartidoEstado[] }> {
    return this.prisma.$transaction(async (tx) => {
      const t = await this.bloquear(tx, torneoId);
      const f = await tx.torneo.findUniqueOrThrow({ where: { id: torneoId }, select: camposJuego });
      const antes = f.partidos.map(aEstado);
      const cambios = decidir(t, {
        jornadas: f.jornadas.map((j) => j.inicio),
        zonas: f.zonas,
        parejas: f.parejas.map(({ jugadores, ...p }) => ({
          ...p,
          jugadorIds: jugadores.map((j) => j.jugadorId),
        })),
        partidos: antes,
      });
      if (cambios.pareja) {
        const { id, estado } = cambios.pareja;
        await tx.pareja.update({ where: { id }, data: { estado, activa: estado !== 'ANULADA' } });
      }
      const despues = cambios.partidos ?? antes;
      // Pocos partidos cambian por vez: se actualizan de a uno, sin arreglos con nulos.
      const cambiados = despues.filter(
        (p) =>
          !mismoPartido(
            p,
            antes.find((a) => a.id === p.id)!,
          ),
      );
      for (const p of cambiados) {
        await tx.partido.updateMany({
          where: { id: p.id },
          data: {
            pareja1Id: p.pareja1Id,
            pareja2Id: p.pareja2Id,
            resultado: p.resultado?.tipo ?? null,
            ganador: p.resultado?.ganador ?? null,
          },
        });
      }
      if (cambiados.length > 0) {
        await tx.setPartido.deleteMany({
          where: { partidoId: { in: cambiados.map((p) => p.id) } },
        });
        await tx.setPartido.createMany({
          data: cambiados.flatMap((p) =>
            (p.resultado?.sets ?? []).map((s, i) => ({ partidoId: p.id, numero: i + 1, ...s })),
          ),
        });
      }
      if (cambios.puntajes?.length) {
        await tx.puntaje.createMany({ data: cambios.puntajes.map((x) => ({ ...x, torneoId })) });
      }
      if (cambios.estado) {
        const finalizadoEn = cambios.estado === 'FINALIZADO' ? new Date() : null;
        await tx.torneo.update({
          where: { id: torneoId },
          data: { estado: cambios.estado, finalizadoEn },
        });
      }
      return { antes, despues };
    });
  }

  // RF-38: torneos del dueño con partidos en ese complejo entre desde y hasta, salvo cancelados.
  async agenda(
    circuitoIds: string[],
    complejoId: string,
    desde: Date,
    hasta: Date,
  ): Promise<{
    ids: string[];
    torneos: (FixtureFila & {
      id: string;
      nombre: string;
      estado: EstadoTorneo;
      inscripcionCierraEn: Date;
    })[];
  }> {
    const partidos = await this.prisma.partido.findMany({
      where: {
        torneo: { circuitoId: { in: circuitoIds }, estado: { not: 'CANCELADO' } },
        cancha: { complejoId },
        inicio: { gte: desde, lt: hasta },
      },
      orderBy: [{ inicio: 'asc' }, { cancha: { nombre: 'asc' } }, { numero: 'asc' }],
      select: { id: true, torneoId: true },
    });
    const torneos = await this.prisma.torneo.findMany({
      where: { id: { in: [...new Set(partidos.map((p) => p.torneoId))] } },
      select: { ...camposFixture, id: true, nombre: true, estado: true, inscripcionCierraEn: true },
    });
    return { ids: partidos.map((p) => p.id), torneos };
  }

  // Partidos con horario de los torneos del dueño que pueden pisarse con [desde, hasta).
  async ubicados(circuitoIds: string[], desde: Date, hasta: Date): Promise<Ubicado[]> {
    const jugadores = { select: { jugadores: { select: { jugadorId: true } } } } as const;
    const filas = await this.prisma.partido.findMany({
      where: {
        torneo: { circuitoId: { in: circuitoIds }, estado: { notIn: ['CANCELADO'] } },
        canchaId: { not: null },
        inicio: { gt: desde, lt: hasta },
      },
      select: { id: true, canchaId: true, inicio: true, pareja1: jugadores, pareja2: jugadores },
    });
    return filas.map((f) => ({
      id: f.id,
      canchaId: f.canchaId!,
      inicio: f.inicio!,
      jugadorIds: [f.pareja1, f.pareja2].flatMap((p) => p?.jugadores.map((j) => j.jugadorId) ?? []),
    }));
  }

  private async bloquear(tx: Tx, torneoId: string): Promise<TorneoEstado> {
    await tx.$queryRaw`SELECT 1 FROM torneos WHERE id = ${torneoId}::uuid FOR UPDATE`;
    return tx.torneo.findUniqueOrThrow({
      where: { id: torneoId },
      select: { estado: true, inscripcionCierraEn: true },
    });
  }
}

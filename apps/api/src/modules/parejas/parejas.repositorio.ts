import { Injectable } from '@nestjs/common';
import type { EstadoPareja, JugadorSoyNuevo } from '@padelpro/shared';
import { Prisma } from '@prisma/client';
import { ErrorApi } from '../../common/error-api';
import { PrismaService } from '../../common/prisma.service';

export type JugadorNuevo = Omit<JugadorSoyNuevo, 'tipo'>;

export const dniEnListado = (i: number): ErrorApi =>
  new ErrorApi('DNI_EN_LISTADO', 'Ese DNI ya está en tu listado de jugadores.', [
    { field: `jugadores.${i}.dni`, message: 'Ese DNI ya está en tu listado: elegilo de la lista.' },
  ]);

export const yaInscripto = (i?: number): ErrorApi =>
  new ErrorApi('JUGADOR_YA_INSCRIPTO', 'Un jugador ya está anotado en otra pareja del torneo.', [
    {
      field: i === undefined ? 'jugadores' : `jugadores.${i}`,
      message: 'Ya está anotado en otra pareja de este torneo.',
    },
  ]);

// P2002: violó una restricción única de la base.
const siRepetido =
  (error: ErrorApi) =>
  (e: unknown): never => {
    throw e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002' ? error : e;
  };

const campos = {
  id: true,
  estado: true,
  origen: true,
  inscriptaEn: true,
  jugadores: {
    orderBy: { posicion: 'asc' },
    select: {
      pago: true,
      jugador: {
        select: {
          id: true,
          nombre: true,
          apellido: true,
          dni: true,
          sexo: true,
          categoria: true,
          telefono: true,
        },
      },
    },
  },
  // Para `jugo`: alcanza con saber si hay algún resultado cargado.
  partidos1: { where: { resultado: { not: null } }, select: { id: true }, take: 1 },
  partidos2: { where: { resultado: { not: null } }, select: { id: true }, take: 1 },
} satisfies Prisma.ParejaSelect;
export type ParejaFila = Prisma.ParejaGetPayload<{ select: typeof campos }>;

const camposTorneo = { estado: true, inscripcionCierraEn: true, cupoParejas: true } as const;
export type TorneoBloqueado = Prisma.TorneoGetPayload<{ select: typeof camposTorneo }> & {
  libres: number;
};

@Injectable()
export class ParejasRepositorio {
  constructor(private readonly prisma: PrismaService) {}

  // RF-19: de la primera a la última en inscribirse. Las dadas de baja (ANULADA) no figuran.
  // shortcut: sin paginar, como dice el contrato; la lista de espera no tiene tope.
  listar(torneoId: string): Promise<ParejaFila[]> {
    return this.prisma.pareja.findMany({
      where: { torneoId, activa: true },
      orderBy: [{ inscriptaEn: 'asc' }, { id: 'asc' }],
      select: campos,
    });
  }

  ver(id: string): Promise<ParejaFila> {
    return this.prisma.pareja.findUniqueOrThrow({ where: { id }, select: campos });
  }

  // Sin filtro de dueño: lo controla el servicio con TorneosService (EC-15).
  async torneoDe(id: string): Promise<string | null> {
    const fila = await this.prisma.pareja.findUnique({ where: { id }, select: { torneoId: true } });
    return fila?.torneoId ?? null;
  }

  // ADR-11 y EC-31: la única función que mira el cupo. Bloquea el torneo hasta el fin de la
  // transacción y cuenta las confirmadas, así dos confirmaciones a la vez no pasan las dos.
  // La usan la confirmación y la carga manual (P-08).
  conCupo<T>(
    torneoId: string,
    usar: (tx: Prisma.TransactionClient, t: TorneoBloqueado) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT 1 FROM torneos WHERE id = ${torneoId}::uuid FOR UPDATE`;
      const t = await tx.torneo.findUniqueOrThrow({
        where: { id: torneoId },
        select: camposTorneo,
      });
      const confirmadas = await tx.pareja.count({ where: { torneoId, estado: 'CONFIRMADA' } });
      return usar(tx, { ...t, libres: t.cupoParejas - confirmadas });
    });
  }

  // La pareja se lee con el torneo ya bloqueado, para decidir sobre su estado al día.
  // Confirmar, desmarcar y dar de baja: activa acompaña al estado (CHECK de la tabla parejas).
  async cambiarEstado(
    id: string,
    torneoId: string,
    decidir: (actual: EstadoPareja, t: TorneoBloqueado) => EstadoPareja,
  ): Promise<void> {
    await this.conCupo(torneoId, async (tx, t) => {
      const { estado } = await tx.pareja.findUniqueOrThrow({
        where: { id },
        select: { estado: true },
      });
      const nuevo = decidir(estado, t);
      if (nuevo !== estado) {
        await tx.pareja.update({
          where: { id },
          data: { estado: nuevo, activa: nuevo !== 'ANULADA' },
        });
      }
    });
  }

  // RF-17: crea los jugadores nuevos y la pareja, todo o nada, con el torneo bloqueado (ADR-11).
  // Si otra inscripción ganó de mano, las restricciones únicas de la base la frenan acá (RN-08).
  cargar(
    torneoId: string,
    duenoId: string,
    jugadores: ReadonlyArray<{ id: string } | JugadorNuevo>,
    decidir: (t: TorneoBloqueado) => EstadoPareja,
  ): Promise<string> {
    return this.conCupo(torneoId, (tx, t) =>
      this.crear(tx, torneoId, duenoId, jugadores, { estado: decidir(t), origen: 'MANUAL' }),
    );
  }

  // CU-10: la nueva toma el lugar en la lista, la zona y los partidos de una que no jugó. La vieja
  // queda anulada antes, así uno de sus jugadores puede seguir en la nueva (RN-08).
  reemplazar(
    torneoId: string,
    viejaId: string,
    duenoId: string,
    jugadores: ReadonlyArray<{ id: string } | JugadorNuevo>,
    controlar: (t: TorneoBloqueado, vieja: { estado: EstadoPareja; jugo: boolean }) => void,
  ): Promise<string> {
    return this.conCupo(torneoId, async (tx, t) => {
      const vieja = await tx.pareja.findUniqueOrThrow({
        where: { id: viejaId },
        select: { estado: true, inscriptaEn: true, zonaId: true, ordenEnZona: true, sorteo: true },
      });
      const jugados = await tx.partido.count({
        where: { resultado: { not: null }, OR: [{ pareja1Id: viejaId }, { pareja2Id: viejaId }] },
      });
      controlar(t, { estado: vieja.estado, jugo: jugados > 0 });
      await tx.pareja.update({
        where: { id: viejaId },
        data: { estado: 'ANULADA', activa: false, zonaId: null, ordenEnZona: null, sorteo: null },
      });
      const id = await this.crear(tx, torneoId, duenoId, jugadores, {
        inscriptaEn: vieja.inscriptaEn,
        zonaId: vieja.zonaId,
        ordenEnZona: vieja.ordenEnZona,
        sorteo: vieja.sorteo,
        estado: 'CONFIRMADA',
        origen: 'MANUAL',
      });
      await tx.partido.updateMany({ where: { pareja1Id: viejaId }, data: { pareja1Id: id } });
      await tx.partido.updateMany({ where: { pareja2Id: viejaId }, data: { pareja2Id: id } });
      return id;
    });
  }

  private async crear(
    tx: Prisma.TransactionClient,
    torneoId: string,
    duenoId: string,
    jugadores: ReadonlyArray<{ id: string } | JugadorNuevo>,
    datos: Omit<Prisma.ParejaUncheckedCreateInput, 'torneoId'>,
  ): Promise<string> {
    const existentes = jugadores.flatMap((j) => ('id' in j ? [j.id] : []));
    const anotados = await tx.parejaJugador.findMany({
      where: { torneoId, activa: true, jugadorId: { in: existentes } },
      select: { jugadorId: true },
    });
    const repetido = jugadores.findIndex(
      (j) => 'id' in j && anotados.some((a) => a.jugadorId === j.id),
    );
    if (repetido >= 0) throw yaInscripto(repetido);
    const ids: string[] = [];
    for (const [i, j] of jugadores.entries()) {
      if ('id' in j) {
        ids.push(j.id);
        continue;
      }
      const nuevo = await tx.jugador
        .create({ data: { ...j, duenoId }, select: { id: true } })
        .catch(siRepetido(dniEnListado(i)));
      ids.push(nuevo.id);
    }
    const { id } = await tx.pareja.create({ data: { ...datos, torneoId }, select: { id: true } });
    await tx.parejaJugador
      .createMany({
        data: ids.map((jugadorId, i) => ({ parejaId: id, torneoId, jugadorId, posicion: i + 1 })),
      })
      .catch(siRepetido(yaInscripto()));
    return id;
  }

  // RF-20: devuelve false si el jugador no es de esa pareja.
  async marcarPago(parejaId: string, jugadorId: string, pago: boolean): Promise<boolean> {
    const { count } = await this.prisma.parejaJugador.updateMany({
      where: { parejaId, jugadorId },
      data: { pago },
    });
    return count > 0;
  }
}

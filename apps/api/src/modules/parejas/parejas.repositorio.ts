import { Injectable } from '@nestjs/common';
import type { EstadoPareja } from '@padelpro/shared';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../common/prisma.service';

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
  async confirmar(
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
      if (nuevo !== estado) await tx.pareja.update({ where: { id }, data: { estado: nuevo } });
    });
  }
}

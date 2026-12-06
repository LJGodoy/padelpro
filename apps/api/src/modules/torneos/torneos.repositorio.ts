import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { EstadoTorneo } from '@padelpro/shared';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../common/prisma.service';

const campos = {
  id: true,
  circuitoId: true,
  complejoId: true,
  nombre: true,
  tipo: true,
  estado: true,
  cupoParejas: true,
  inscripcionCierraEn: true,
  codigoPublico: true,
  banner: { select: { id: true } },
  canchas: { select: { canchaId: true }, orderBy: { canchaId: 'asc' } },
  jornadas: { select: { inicio: true, fin: true }, orderBy: { inicio: 'asc' } },
  _count: { select: { parejas: { where: { estado: 'CONFIRMADA' } } } },
} satisfies Prisma.TorneoSelect;
export type TorneoFila = Prisma.TorneoGetPayload<{ select: typeof campos }>;

const camposPublicos = {
  ...campos,
  circuito: {
    select: { nombre: true, slug: true, tipoCategoria: true, valorCategoria: true, duenoId: true },
  },
  complejo: { select: { nombre: true, direccion: true } },
  canchas: {
    select: {
      canchaId: true,
      cancha: { select: { complejo: { select: { id: true, nombre: true, direccion: true } } } },
    },
    orderBy: { canchaId: 'asc' },
  },
} satisfies Prisma.TorneoSelect;
export type TorneoPublicoFila = Prisma.TorneoGetPayload<{ select: typeof camposPublicos }>;

interface Franja {
  inicio: Date;
  fin: Date;
}

export interface CambiosTorneo {
  datos: Prisma.TorneoUncheckedUpdateInput;
  canchaIds?: string[];
  jornadas?: Franja[];
  borrarFixture?: boolean;
}

@Injectable()
export class TorneosRepositorio {
  constructor(private readonly prisma: PrismaService) {}

  // La pertenencia la da la lista de circuitos del dueño, que trae CircuitosService (EC-15).
  buscar(circuitoIds: string[], filtro: Prisma.TorneoWhereInput = {}): Promise<TorneoFila[]> {
    return this.prisma.torneo.findMany({
      where: { AND: [{ circuitoId: { in: circuitoIds } }, filtro] },
      orderBy: [{ creadoEn: 'desc' }, { id: 'asc' }],
      select: campos,
    });
  }

  // Sin filtro de dueño: el código público es la llave de las páginas públicas.
  porCodigo(codigoPublico: string): Promise<TorneoPublicoFila | null> {
    return this.prisma.torneo.findUnique({ where: { codigoPublico }, select: camposPublicos });
  }

  async banner(id: string): Promise<Uint8Array | null> {
    const fila = await this.prisma.banner.findUnique({ where: { id }, select: { imagen: true } });
    return fila?.imagen ?? null;
  }

  async crear(
    datos: Prisma.TorneoUncheckedCreateInput,
    canchaIds: string[],
    jornadas: Franja[],
  ): Promise<string> {
    const { id } = await this.prisma.torneo.create({
      data: {
        ...datos,
        canchas: { createMany: { data: canchaIds.map((canchaId) => ({ canchaId })) } },
        jornadas: { createMany: { data: jornadas } },
      },
      select: { id: true },
    });
    return id;
  }

  // Bloquea el torneo (ADR-11), le pasa lo guardado a decidir y aplica sus cambios, todo en una transacción.
  async editar(id: string, decidir: (actual: TorneoFila) => CambiosTorneo): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT 1 FROM torneos WHERE id = ${id}::uuid FOR UPDATE`;
      const { datos, canchaIds, jornadas, borrarFixture } = decidir(
        await tx.torneo.findUniqueOrThrow({ where: { id }, select: campos }),
      );
      await tx.torneo.update({ where: { id }, data: datos });
      if (canchaIds) {
        await tx.torneoCancha.deleteMany({ where: { torneoId: id } });
        await tx.torneoCancha.createMany({
          data: canchaIds.map((canchaId) => ({ torneoId: id, canchaId })),
        });
      }
      if (jornadas) {
        await tx.jornada.deleteMany({ where: { torneoId: id } });
        await tx.jornada.createMany({ data: jornadas.map((j) => ({ ...j, torneoId: id })) });
      }
      if (borrarFixture) {
        await tx.partido.deleteMany({ where: { torneoId: id } });
        await tx.pareja.updateMany({
          where: { torneoId: id },
          data: { zonaId: null, ordenEnZona: null, sorteo: null },
        });
        await tx.zona.deleteMany({ where: { torneoId: id } });
      }
    });
  }

  // RF-29: al suspender al dueño se cierran sus inscripciones abiertas (CU-17).
  async cerrarInscripciones(
    circuitoIds: string[],
    { desde, hacia }: { desde: readonly EstadoTorneo[]; hacia: EstadoTorneo },
  ): Promise<void> {
    await this.prisma.torneo.updateMany({
      where: { circuitoId: { in: circuitoIds }, estado: { in: [...desde] } },
      data: { estado: hacia },
    });
  }

  // Cada imagen nueva recibe otro id, así su dirección pública cambia (docs/api.md 2.8).
  async guardarBanner(torneoId: string, imagen: Buffer): Promise<void> {
    await this.prisma.banner.upsert({
      where: { torneoId },
      create: { torneoId, imagen },
      update: { imagen, id: randomUUID() },
    });
  }

  async quitarBanner(torneoId: string): Promise<void> {
    await this.prisma.banner.deleteMany({ where: { torneoId } });
  }
}

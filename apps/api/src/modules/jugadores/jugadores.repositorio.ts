import { Injectable } from '@nestjs/common';
import type { JugadorEdicion, JugadorFiltro } from '@padelpro/shared';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../common/prisma.service';

const campos = {
  id: true,
  nombre: true,
  apellido: true,
  dni: true,
  sexo: true,
  categoria: true,
  telefono: true,
} satisfies Prisma.JugadorSelect;
export type JugadorFila = Prisma.JugadorGetPayload<{ select: typeof campos }>;

@Injectable()
export class JugadoresRepositorio {
  constructor(private readonly prisma: PrismaService) {}

  // RF-21: cada palabra tiene que aparecer en el nombre, el apellido o el comienzo del DNI.
  async buscar(
    duenoId: string,
    { buscar, page, pageSize }: JugadorFiltro,
  ): Promise<{ filas: JugadorFila[]; total: number }> {
    const where: Prisma.JugadorWhereInput = {
      duenoId,
      AND: (buscar ?? '')
        .split(/\s+/)
        .filter(Boolean)
        .map((palabra) => ({
          OR: [
            { nombre: { contains: palabra, mode: 'insensitive' } },
            { apellido: { contains: palabra, mode: 'insensitive' } },
            { dni: { startsWith: palabra } },
          ],
        })),
    };
    const [filas, total] = await this.prisma.$transaction([
      this.prisma.jugador.findMany({
        where,
        orderBy: [{ apellido: 'asc' }, { nombre: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: campos,
      }),
      this.prisma.jugador.count({ where }),
    ]);
    return { filas, total };
  }

  // Siempre con el dueño (EC-25): otro dueño no ve sus jugadores.
  delDueno(duenoId: string, ids: string[]): Promise<JugadorFila[]> {
    return this.prisma.jugador.findMany({ where: { duenoId, id: { in: ids } }, select: campos });
  }

  porDni(duenoId: string, dnis: string[]): Promise<JugadorFila[]> {
    return this.prisma.jugador.findMany({ where: { duenoId, dni: { in: dnis } }, select: campos });
  }

  // RF-22 y EC-31: el cambio de categoría queda en el historial en la misma transacción. Bloquea al
  // jugador para que dos cambios a la vez no anoten la misma categoría anterior.
  editar(id: string, datos: JugadorEdicion, autorId: string): Promise<JugadorFila> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT 1 FROM jugadores WHERE id = ${id}::uuid FOR UPDATE`;
      const { categoria } = await tx.jugador.findUniqueOrThrow({
        where: { id },
        select: { categoria: true },
      });
      if (datos.categoria !== undefined && datos.categoria !== categoria) {
        await tx.cambioCategoria.create({
          data: {
            jugadorId: id,
            categoriaAnterior: categoria,
            categoriaNueva: datos.categoria,
            cambiadaPor: autorId,
          },
        });
      }
      return tx.jugador.update({ where: { id }, data: datos, select: campos });
    });
  }

  cambios(jugadorId: string): Promise<
    {
      categoriaAnterior: number;
      categoriaNueva: number;
      cambiadaEn: Date;
      autor: { nombre: string; apellido: string };
    }[]
  > {
    return this.prisma.cambioCategoria.findMany({
      where: { jugadorId },
      orderBy: [{ cambiadaEn: 'desc' }, { id: 'desc' }],
      select: {
        categoriaAnterior: true,
        categoriaNueva: true,
        cambiadaEn: true,
        autor: { select: { nombre: true, apellido: true } },
      },
    });
  }
}

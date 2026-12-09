import { Injectable } from '@nestjs/common';
import type { Circuito, CircuitoEntrada } from '@padelpro/shared';
import { PrismaService } from '../../common/prisma.service';

const campos = {
  id: true,
  nombre: true,
  slug: true,
  tipo: true,
  tipoCategoria: true,
  valorCategoria: true,
};

@Injectable()
export class CircuitosRepositorio {
  constructor(private readonly prisma: PrismaService) {}

  listar(duenoId: string): Promise<Circuito[]> {
    return this.prisma.circuito.findMany({
      where: { duenoId },
      orderBy: { creadoEn: 'asc' },
      select: campos,
    });
  }

  async slugsQueEmpiezanCon(base: string): Promise<Set<string>> {
    const filas = await this.prisma.circuito.findMany({
      where: { slug: { startsWith: base } },
      select: { slug: true },
    });
    return new Set(filas.map((f) => f.slug));
  }

  crear(duenoId: string, datos: CircuitoEntrada, slug: string): Promise<Circuito> {
    return this.prisma.circuito.create({ data: { ...datos, duenoId, slug }, select: campos });
  }

  // updateMany filtra por dueño en la misma consulta (EC-25): ajeno e inexistente dan 0 filas.
  async renombrar(id: string, duenoId: string, nombre: string): Promise<Circuito | null> {
    const { count } = await this.prisma.circuito.updateMany({
      where: { id, duenoId },
      data: { nombre },
    });
    return count ? this.prisma.circuito.findUnique({ where: { id }, select: campos }) : null;
  }
}

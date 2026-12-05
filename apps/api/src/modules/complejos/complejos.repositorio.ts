import { Injectable } from '@nestjs/common';
import type { Cancha, CanchaEntrada, Complejo, ComplejoEntrada } from '@padelpro/shared';
import { PrismaService } from '../../common/prisma.service';

const campos = {
  id: true,
  nombre: true,
  direccion: true,
  canchas: { select: { id: true, nombre: true }, orderBy: { nombre: 'asc' as const } },
};

@Injectable()
export class ComplejosRepositorio {
  constructor(private readonly prisma: PrismaService) {}

  listar(duenoId: string): Promise<Complejo[]> {
    return this.prisma.complejo.findMany({
      where: { duenoId },
      orderBy: [{ nombre: 'asc' }, { id: 'asc' }],
      select: campos,
    });
  }

  crear(duenoId: string, datos: ComplejoEntrada): Promise<Complejo> {
    return this.prisma.complejo.create({ data: { ...datos, duenoId }, select: campos });
  }

  // updateMany filtra por dueño en la misma consulta (EC-25): ajeno e inexistente dan 0 filas.
  async editar(id: string, duenoId: string, datos: ComplejoEntrada): Promise<Complejo | null> {
    const { count } = await this.prisma.complejo.updateMany({
      where: { id, duenoId },
      data: datos,
    });
    return count ? this.prisma.complejo.findUnique({ where: { id }, select: campos }) : null;
  }

  esDe(id: string, duenoId: string): Promise<boolean> {
    return this.prisma.complejo.count({ where: { id, duenoId } }).then((n) => n > 0);
  }

  agregarCancha(complejoId: string, datos: CanchaEntrada): Promise<Cancha> {
    return this.prisma.cancha.create({
      data: { ...datos, complejoId },
      select: { id: true, nombre: true },
    });
  }
}

import { Injectable } from '@nestjs/common';
import type { PaginaPedido } from '@padelpro/shared';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../common/prisma.service';

const campos = {
  id: true,
  nombre: true,
  apellido: true,
  email: true,
  creadoEn: true,
  suspendidoEn: true,
} satisfies Prisma.UsuarioSelect;
export type CuentaFila = Prisma.UsuarioGetPayload<{ select: typeof campos }>;

// Solo cuentas de dueños: el administrador no se lista ni se suspende a sí mismo, y las demos
// (P-14) son de visitantes y se borran solas.
const duenos = { rol: 'DUENO', demoHasta: null } as const;

@Injectable()
export class AdminRepositorio {
  constructor(private readonly prisma: PrismaService) {}

  async listar({ page, pageSize }: PaginaPedido): Promise<{ filas: CuentaFila[]; total: number }> {
    const [filas, total] = await this.prisma.$transaction([
      this.prisma.usuario.findMany({
        where: duenos,
        orderBy: [{ apellido: 'asc' }, { nombre: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: campos,
      }),
      this.prisma.usuario.count({ where: duenos }),
    ]);
    return { filas, total };
  }

  // RF-29 y ADR-08: al suspender se borran sus sesiones, así la cookie ya no renueva la credencial.
  // Repetirlo conserva la fecha de la primera suspensión (EC-28). null si no es una cuenta de dueño.
  suspender(id: string, suspendida: boolean, ahora: Date): Promise<CuentaFila | null> {
    return this.prisma.$transaction(async (tx) => {
      const cuenta = await tx.usuario.findFirst({ where: { id, ...duenos }, select: campos });
      if (!cuenta) return null;
      if (!suspendida) {
        return tx.usuario.update({ where: { id }, data: { suspendidoEn: null }, select: campos });
      }
      await tx.sesion.deleteMany({ where: { usuarioId: id } });
      return tx.usuario.update({
        where: { id },
        data: { suspendidoEn: cuenta.suspendidoEn ?? ahora },
        select: campos,
      });
    });
  }
}

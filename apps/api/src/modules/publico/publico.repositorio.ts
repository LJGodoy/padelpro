import { Injectable } from '@nestjs/common';
import type { TipoTorneo } from '@padelpro/shared';
import { PrismaService } from '../../common/prisma.service';

@Injectable()
export class PublicoRepositorio {
  constructor(private readonly prisma: PrismaService) {}

  // Sin filtro de dueño: el slug es público. Los borradores no se listan (SDD P-12).
  circuito(slug: string) {
    return this.prisma.circuito.findUnique({
      where: { slug },
      select: {
        id: true,
        nombre: true,
        tipoCategoria: true,
        valorCategoria: true,
        torneos: {
          where: { estado: { not: 'BORRADOR' } },
          orderBy: [{ creadoEn: 'desc' }, { id: 'asc' }],
          select: {
            codigoPublico: true,
            nombre: true,
            tipo: true,
            estado: true,
            inscripcionCierraEn: true,
          },
        },
      },
    });
  }

  async anios(circuitoId: string): Promise<number[]> {
    const filas = await this.prisma.ranking.findMany({
      where: { circuitoId },
      distinct: ['anio'],
      orderBy: { anio: 'desc' },
      select: { anio: true },
    });
    return filas.map((f) => f.anio);
  }

  // De cada jugador solo el nombre y el apellido: nunca el DNI ni el teléfono (RNF-04).
  async ranking(circuitoId: string, tipo: TipoTorneo, anio: number) {
    const filas = await this.prisma.ranking.findMany({
      where: { circuitoId, tipo, anio },
      select: { jugadorId: true, puesto: true, puntos: true, titulos: true, finales: true },
    });
    const jugadores = await this.prisma.jugador.findMany({
      where: { id: { in: filas.map((f) => f.jugadorId) } },
      select: { id: true, nombre: true, apellido: true },
    });
    const nombres = new Map(jugadores.map((j) => [j.id, j]));
    return filas.map(({ jugadorId, ...fila }) => ({
      ...fila,
      nombre: nombres.get(jugadorId)!.nombre,
      apellido: nombres.get(jugadorId)!.apellido,
    }));
  }
}

import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';

// Solo puntajes de torneos finalizados: el torneo da la fecha del detalle y de la marca de categoría.
const delCircuito = (circuitoId: string, anio: number) => ({
  anio,
  torneo: { circuitoId, finalizadoEn: { not: null } },
});

@Injectable()
export class RankingRepositorio {
  constructor(private readonly prisma: PrismaService) {}

  // Filtra por dueño en la misma consulta (EC-25): ajeno e inexistente dan null.
  circuitoDelDueno(id: string, duenoId: string) {
    return this.prisma.circuito.findFirst({ where: { id, duenoId }, select: { id: true } });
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

  // Cuatro consultas para todo el ranking. De cada jugador nunca el DNI ni el teléfono (RNF-04).
  async ranking(circuitoId: string, anio: number) {
    const filas = await this.prisma.ranking.findMany({
      where: { circuitoId, anio },
      select: { jugadorId: true, puesto: true, puntos: true, titulos: true, finales: true },
    });
    const ids = filas.map((f) => f.jugadorId);
    const [jugadores, puntajes, cambios] = await Promise.all([
      this.prisma.jugador.findMany({
        where: { id: { in: ids } },
        select: { id: true, nombre: true, apellido: true, categoria: true },
      }),
      this.prisma.puntaje.findMany({
        where: delCircuito(circuitoId, anio),
        select: { jugadorId: true, torneo: { select: { finalizadoEn: true } } },
      }),
      this.prisma.cambioCategoria.findMany({
        where: { jugadorId: { in: ids } },
        select: { jugadorId: true, categoriaAnterior: true, cambiadaEn: true },
      }),
    ]);
    return { filas, jugadores, puntajes, cambios };
  }

  jugador(id: string) {
    return this.prisma.jugador.findUnique({
      where: { id },
      select: { nombre: true, apellido: true },
    });
  }

  puntajesDelJugador(circuitoId: string, anio: number, jugadorId: string) {
    return this.prisma.puntaje.findMany({
      where: { ...delCircuito(circuitoId, anio), jugadorId },
      orderBy: [{ torneo: { finalizadoEn: 'asc' } }, { torneoId: 'asc' }],
      select: {
        instancia: true,
        puntos: true,
        torneo: { select: { nombre: true, codigoPublico: true, finalizadoEn: true } },
      },
    });
  }
}

import { Injectable } from '@nestjs/common';
import type { JugadorSoyNuevo } from '@padelpro/shared';
import { Prisma } from '@prisma/client';
import { ErrorApi } from '../../common/error-api';
import { PrismaService } from '../../common/prisma.service';

export type JugadorNuevo = Omit<JugadorSoyNuevo, 'tipo'>;
export type JugadorGuardado = Prisma.JugadorGetPayload<{
  select: { id: true; dni: true; nombre: true; apellido: true; sexo: true; categoria: true };
}>;

export const dniEnListado = (i: number): ErrorApi =>
  new ErrorApi('DNI_EN_LISTADO', 'Ese DNI ya está en el listado del organizador.', [
    { field: `jugadores.${i}.dni`, message: 'Ese DNI ya está anotado: elegí "Ya jugué".' },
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

@Injectable()
export class InscripcionesRepositorio {
  constructor(private readonly prisma: PrismaService) {}

  // shortcut: lee y crea jugadores acá hasta que exista el módulo de jugadores (P-08).
  jugadoresPorDni(duenoId: string, dnis: string[]): Promise<JugadorGuardado[]> {
    return this.prisma.jugador.findMany({
      where: { duenoId, dni: { in: dnis } },
      select: { id: true, dni: true, nombre: true, apellido: true, sexo: true, categoria: true },
    });
  }

  // Los que ya están en una pareja activa del torneo (RN-08).
  async inscriptos(torneoId: string, jugadorIds: string[]): Promise<string[]> {
    const filas = await this.prisma.parejaJugador.findMany({
      where: { torneoId, activa: true, jugadorId: { in: jugadorIds } },
      select: { jugadorId: true },
    });
    return filas.map((f) => f.jugadorId);
  }

  // Todo o nada. Si otra inscripción ganó de mano, las restricciones únicas de la base
  // (jugadores por dueño y DNI, ux_jugador_por_torneo) la frenan acá (ADR-11, RN-08).
  inscribir(
    torneoId: string,
    duenoId: string,
    jugadores: ReadonlyArray<{ id: string } | JugadorNuevo>,
  ): Promise<string> {
    return this.prisma.$transaction(async (tx) => {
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
      const { id } = await tx.pareja.create({
        data: { torneoId, origen: 'LINK', estado: 'ANOTADA' },
        select: { id: true },
      });
      await tx.parejaJugador
        .createMany({
          data: ids.map((jugadorId, i) => ({ parejaId: id, torneoId, jugadorId, posicion: i + 1 })),
        })
        .catch(siRepetido(yaInscripto()));
      return id;
    });
  }
}

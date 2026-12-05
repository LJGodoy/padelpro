import { Injectable } from '@nestjs/common';
import type { Cancha, CanchaEntrada, Complejo, ComplejoEntrada } from '@padelpro/shared';
import { Prisma } from '@prisma/client';
import { ErrorApi } from '../../common/error-api';
import { ComplejosRepositorio } from './complejos.repositorio';

const noEncontrado = (): ErrorApi => new ErrorApi('NO_ENCONTRADO', 'No encontramos ese complejo.');

@Injectable()
export class ComplejosService {
  constructor(private readonly repo: ComplejosRepositorio) {}

  listar(duenoId: string): Promise<Complejo[]> {
    return this.repo.listar(duenoId);
  }

  crear(duenoId: string, datos: ComplejoEntrada): Promise<Complejo> {
    return this.repo.crear(duenoId, datos);
  }

  async editar(duenoId: string, id: string, datos: ComplejoEntrada): Promise<Complejo> {
    const complejo = await this.repo.editar(id, duenoId, datos);
    if (!complejo) throw noEncontrado();
    return complejo;
  }

  // CU-03: con un nombre repetido en el complejo el sistema pide otro (UNIQUE complejo_id, nombre).
  async agregarCancha(duenoId: string, id: string, datos: CanchaEntrada): Promise<Cancha> {
    if (!(await this.repo.esDe(id, duenoId))) throw noEncontrado();
    return this.repo.agregarCancha(id, datos).catch((error: unknown) => {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ErrorApi('VALIDACION', 'Hay datos que faltan o no son válidos.', [
          { field: 'nombre', message: 'Ya hay una cancha con ese nombre en el complejo.' },
        ]);
      }
      throw error;
    });
  }
}

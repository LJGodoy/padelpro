import { Injectable } from '@nestjs/common';
import type { Circuito, CircuitoEdicion, CircuitoEntrada } from '@padelpro/shared';
import { Prisma } from '@prisma/client';
import { ErrorApi } from '../../common/error-api';
import { CircuitosRepositorio } from './circuitos.repositorio';

const INTENTOS = 5;

// "Torneo Ñandú Pro" -> "torneo-nandu-pro". Máximo 110 para dejar lugar al "-N" (columna de 120).
export function slugDe(nombre: string): string {
  const base = nombre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 110)
    .replace(/-+$/, '');
  return base || 'circuito';
}

@Injectable()
export class CircuitosService {
  constructor(private readonly repo: CircuitosRepositorio) {}

  listar(duenoId: string): Promise<Circuito[]> {
    return this.repo.listar(duenoId);
  }

  async crear(duenoId: string, datos: CircuitoEntrada): Promise<Circuito> {
    const base = slugDe(datos.nombre);
    // Dos altas a la vez pueden elegir el mismo slug: la restricción única de la base lo ataja y se reintenta.
    for (let i = 0; i < INTENTOS; i++) {
      const usados = await this.repo.slugsQueEmpiezanCon(base);
      let slug = base;
      for (let n = 2; usados.has(slug); n++) slug = `${base}-${n}`;
      try {
        return await this.repo.crear(duenoId, datos, slug);
      } catch (error) {
        if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')) {
          throw error;
        }
      }
    }
    throw new Error('No se pudo asignar una dirección pública al circuito.');
  }

  // El slug no cambia al renombrar.
  async editar(duenoId: string, id: string, { nombre }: CircuitoEdicion): Promise<Circuito> {
    const circuito = await this.repo.renombrar(id, duenoId, nombre);
    if (!circuito) throw new ErrorApi('NO_ENCONTRADO', 'No encontramos ese circuito.');
    return circuito;
  }
}

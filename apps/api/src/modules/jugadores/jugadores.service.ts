import { Injectable } from '@nestjs/common';
import {
  aIsoArgentina,
  type CambioCategoria,
  type Jugador,
  type JugadorEdicion,
  type JugadorFiltro,
  type Pagina,
} from '@padelpro/shared';
import { ErrorApi } from '../../common/error-api';
import { JugadoresRepositorio, type JugadorFila } from './jugadores.repositorio';

const noEncontrado = (): ErrorApi => new ErrorApi('NO_ENCONTRADO', 'No encontramos ese jugador.');

@Injectable()
export class JugadoresService {
  constructor(private readonly repo: JugadoresRepositorio) {}

  // CU-04: busca en el listado del dueño (RF-21).
  async listar(duenoId: string, filtro: JugadorFiltro): Promise<Pagina<Jugador>> {
    const { filas, total } = await this.repo.buscar(duenoId, filtro);
    return { data: filas, total, page: filtro.page, pageSize: filtro.pageSize };
  }

  // RF-22 y RN-12: cambia solo este jugador; el mismo DNI con otro dueño es otra fila. Las
  // inscripciones y los puntos apuntan al jugador y no guardan la categoría, así que no cambian.
  async editar(duenoId: string, id: string, datos: JugadorEdicion): Promise<Jugador> {
    await this.controlar(duenoId, id);
    return this.repo.editar(id, datos, duenoId);
  }

  async cambios(duenoId: string, id: string): Promise<CambioCategoria[]> {
    await this.controlar(duenoId, id);
    return (await this.repo.cambios(id)).map((c) => ({
      categoriaAnterior: c.categoriaAnterior,
      categoriaNueva: c.categoriaNueva,
      cambiadaEn: aIsoArgentina(c.cambiadaEn),
      cambiadaPor: `${c.autor.nombre} ${c.autor.apellido}`,
    }));
  }

  // Para la carga manual de parejas (EC-15): solo los del listado del dueño.
  delDueno(duenoId: string, ids: string[]): Promise<JugadorFila[]> {
    return this.repo.delDueno(duenoId, ids);
  }

  porDni(duenoId: string, dnis: string[]): Promise<JugadorFila[]> {
    return this.repo.porDni(duenoId, dnis);
  }

  private async controlar(duenoId: string, id: string): Promise<void> {
    if ((await this.repo.delDueno(duenoId, [id])).length === 0) throw noEncontrado();
  }
}

import { Injectable } from '@nestjs/common';
import {
  aIsoArgentina,
  type CircuitoPublico,
  type FilaRanking,
  type RankingFiltro,
  type TorneoPublico,
} from '@padelpro/shared';
import { ErrorApi } from '../../common/error-api';
import { FixtureService } from '../fixture/fixture.service';
import { estadoEfectivo } from '../torneos/estados';
import { TorneosService } from '../torneos/torneos.service';
import { PublicoRepositorio } from './publico.repositorio';

// Consulta pública (P-12, CU-16): sin sesión, y sin datos de contacto de los jugadores.
@Injectable()
export class PublicoService {
  constructor(
    private readonly repo: PublicoRepositorio,
    private readonly torneos: TorneosService,
    private readonly fixture: FixtureService,
  ) {}

  // El fixture se muestra desde que el torneo empieza.
  async verTorneo(codigo: string, ahora = new Date()): Promise<TorneoPublico> {
    const torneo = await this.torneos.verPublico(codigo, ahora);
    if (torneo.estado !== 'EN_JUEGO' && torneo.estado !== 'FINALIZADO') return torneo;
    return {
      ...torneo,
      fixture: await this.fixture.verPublico(await this.torneos.idPublico(codigo)),
    };
  }

  // Los circuitos de dueños suspendidos siguen visibles (CU-17).
  async verCircuito(slug: string, ahora = new Date()): Promise<CircuitoPublico> {
    const { id, torneos, ...circuito } = await this.circuitoOFalla(slug);
    return {
      ...circuito,
      aniosRanking: await this.repo.anios(id),
      torneos: torneos.map((t) => ({
        codigo: t.codigoPublico!, // los que no son borrador siempre lo tienen
        nombre: t.nombre,
        tipo: t.tipo,
        estado: estadoEfectivo(t, ahora),
      })),
    };
  }

  // Sin año, el año en curso en Argentina. Los empatados comparten puesto (lo da la vista).
  async ranking(
    slug: string,
    { tipo, anio }: RankingFiltro,
    ahora = new Date(),
  ): Promise<FilaRanking[]> {
    const { id } = await this.circuitoOFalla(slug);
    const filas = await this.repo.ranking(
      id,
      tipo,
      anio ?? Number(aIsoArgentina(ahora).slice(0, 4)),
    );
    return filas.sort(
      (a, b) =>
        a.puesto - b.puesto ||
        a.apellido.localeCompare(b.apellido) ||
        a.nombre.localeCompare(b.nombre),
    );
  }

  private async circuitoOFalla(slug: string) {
    const circuito = await this.repo.circuito(slug);
    if (!circuito) throw new ErrorApi('NO_ENCONTRADO', 'No encontramos ese circuito.');
    return circuito;
  }
}

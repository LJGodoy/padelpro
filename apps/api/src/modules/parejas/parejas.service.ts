import { Injectable } from '@nestjs/common';
import { aIsoArgentina, type Confirmacion, type Pareja } from '@padelpro/shared';
import { ErrorApi } from '../../common/error-api';
import { TorneosService } from '../torneos/torneos.service';
import { estadoConfirmado } from './cupo';
import { ParejasRepositorio, type ParejaFila } from './parejas.repositorio';

const aPareja = (f: ParejaFila): Pareja => ({ ...f, inscriptaEn: aIsoArgentina(f.inscriptaEn) });

@Injectable()
export class ParejasService {
  constructor(
    private readonly repo: ParejasRepositorio,
    private readonly torneos: TorneosService,
  ) {}

  // CU-07: lista de inscriptos con los teléfonos, la confirmación y los pagos (RF-19).
  async listar(duenoId: string, torneoId: string): Promise<Pareja[]> {
    if (!(await this.torneos.esDelDueno(duenoId, torneoId))) {
      throw new ErrorApi('NO_ENCONTRADO', 'No encontramos ese torneo.');
    }
    return (await this.repo.listar(torneoId)).map(aPareja);
  }

  // CU-07 y CU-08: marca o desmarca, hasta que empieza el torneo y sin pasarse del cupo (ADR-11).
  async confirmar(
    duenoId: string,
    id: string,
    { confirmada }: Confirmacion,
    ahora = new Date(),
  ): Promise<Pareja> {
    const torneoId = await this.repo.torneoDe(id);
    if (!torneoId || !(await this.torneos.esDelDueno(duenoId, torneoId))) {
      throw new ErrorApi('NO_ENCONTRADO', 'No encontramos esa pareja.');
    }
    await this.repo.confirmar(id, torneoId, (actual, t) => {
      this.torneos.controlarAntesDeEmpezar(t, ahora);
      return estadoConfirmado(actual, confirmada, t.libres);
    });
    return aPareja(await this.repo.ver(id));
  }
}

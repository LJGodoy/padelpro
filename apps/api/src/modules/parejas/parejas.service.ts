import { Injectable } from '@nestjs/common';
import {
  aIsoArgentina,
  type Confirmacion,
  type Pago,
  type Pareja,
  type ParejaManual,
  type Sexo,
} from '@padelpro/shared';
import { ErrorApi } from '../../common/error-api';
import { InscripcionesService } from '../inscripciones/inscripciones.service';
import { JugadoresService } from '../jugadores/jugadores.service';
import { TorneosService } from '../torneos/torneos.service';
import { estadoCargada, estadoConfirmado, estadoDeBaja } from './cupo';
import {
  dniEnListado,
  ParejasRepositorio,
  type JugadorNuevo,
  type ParejaFila,
} from './parejas.repositorio';

const aPareja = (f: ParejaFila): Pareja => ({ ...f, inscriptaEn: aIsoArgentina(f.inscriptaEn) });

@Injectable()
export class ParejasService {
  constructor(
    private readonly repo: ParejasRepositorio,
    private readonly torneos: TorneosService,
    private readonly jugadores: JugadoresService,
    private readonly inscripciones: InscripcionesService,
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
    const torneoId = await this.delDueno(duenoId, id);
    await this.repo.cambiarEstado(id, torneoId, (actual, t) => {
      this.torneos.controlarAntesDeEmpezar(t, ahora);
      return estadoConfirmado(actual, confirmada, t.libres);
    });
    return aPareja(await this.repo.ver(id));
  }

  // CU-09 (RF-17): mismas reglas que el link (RF-15, RN-08), hasta que empieza el torneo. Queda
  // confirmada si hay cupo; si no, anotada al final de la lista (ADR-11).
  async cargar(
    duenoId: string,
    torneoId: string,
    { jugadores }: ParejaManual,
    ahora = new Date(),
  ): Promise<Pareja> {
    const torneo = await this.torneos.paraCargar(duenoId, torneoId);
    const ids = jugadores.flatMap((j) => ('jugadorId' in j ? [j.jugadorId] : []));
    const delListado = new Map((await this.jugadores.delDueno(duenoId, ids)).map((j) => [j.id, j]));
    const dnis = jugadores.flatMap((j) => ('dni' in j ? [j.dni] : []));
    const enListado = new Set((await this.jugadores.porDni(duenoId, dnis)).map((j) => j.dni));
    const pareja = jugadores.map(
      (j, i): { id: string; sexo: Sexo; categoria: number } | JugadorNuevo => {
        if (!('jugadorId' in j)) {
          if (enListado.has(j.dni)) throw dniEnListado(i);
          return j;
        }
        const guardado = delListado.get(j.jugadorId);
        if (!guardado) {
          throw new ErrorApi('NO_ENCONTRADO', 'No encontramos ese jugador.', [
            { field: `jugadores.${i}.jugadorId`, message: 'No está en tu listado de jugadores.' },
          ]);
        }
        return guardado;
      },
    );
    this.inscripciones.controlarReglas(torneo, [pareja[0], pareja[1]]);
    const id = await this.repo.cargar(
      torneoId,
      duenoId,
      pareja.map((j) => ('id' in j ? { id: j.id } : j)),
      (t) => {
        this.torneos.controlarAntesDeEmpezar(t, ahora);
        return estadoCargada(t.libres);
      },
    );
    return aPareja(await this.repo.ver(id));
  }

  // CU-10: solo antes de que empiece el torneo; libera el lugar en el cupo (RF-18).
  async darDeBaja(duenoId: string, id: string, ahora = new Date()): Promise<void> {
    const torneoId = await this.delDueno(duenoId, id);
    await this.repo.cambiarEstado(id, torneoId, (actual, t) => {
      this.torneos.controlarAntesDeEmpezar(t, ahora);
      return estadoDeBaja(actual);
    });
  }

  // RF-20: pagó o no pagó, sin montos.
  async marcarPago(duenoId: string, id: string, jugadorId: string, { pago }: Pago): Promise<void> {
    await this.delDueno(duenoId, id);
    if (!(await this.repo.marcarPago(id, jugadorId, pago))) {
      throw new ErrorApi('NO_ENCONTRADO', 'Ese jugador no está en la pareja.');
    }
  }

  private async delDueno(duenoId: string, id: string): Promise<string> {
    const torneoId = await this.repo.torneoDe(id);
    if (!torneoId || !(await this.torneos.esDelDueno(duenoId, torneoId))) {
      throw new ErrorApi('NO_ENCONTRADO', 'No encontramos esa pareja.');
    }
    return torneoId;
  }
}

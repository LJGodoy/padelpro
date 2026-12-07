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
import { FixtureService } from '../fixture/fixture.service';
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

const aPareja = ({ partidos1, partidos2, ...f }: ParejaFila): Pareja => ({
  ...f,
  inscriptaEn: aIsoArgentina(f.inscriptaEn),
  jugo: partidos1.length + partidos2.length > 0,
});

@Injectable()
export class ParejasService {
  constructor(
    private readonly repo: ParejasRepositorio,
    private readonly torneos: TorneosService,
    private readonly jugadores: JugadoresService,
    private readonly inscripciones: InscripcionesService,
    private readonly fixture: FixtureService,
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
    const pareja = await this.elegibles(duenoId, torneoId, jugadores);
    const id = await this.repo.cargar(torneoId, duenoId, pareja, (t) => {
      this.torneos.controlarAntesDeEmpezar(t, ahora);
      return estadoCargada(t.libres);
    });
    return aPareja(await this.repo.ver(id));
  }

  // CU-10: otra pareja, con las mismas reglas que la carga manual, toma el lugar de una confirmada
  // que no jugó, hasta que el torneo finaliza.
  async reemplazar(
    duenoId: string,
    id: string,
    { jugadores }: ParejaManual,
    ahora = new Date(),
  ): Promise<Pareja> {
    const torneoId = await this.delDueno(duenoId, id);
    const pareja = await this.elegibles(duenoId, torneoId, jugadores);
    const nueva = await this.repo.reemplazar(torneoId, id, duenoId, pareja, (t, vieja) => {
      const estado = this.torneos.estadoAlDia(t, ahora);
      if (estado === 'FINALIZADO' || estado === 'CANCELADO') {
        throw new ErrorApi('ESTADO_INVALIDO', 'El torneo ya terminó.');
      }
      if (vieja.estado !== 'CONFIRMADA') {
        throw new ErrorApi('ESTADO_INVALIDO', 'Solo se reemplaza una pareja confirmada.');
      }
      if (vieja.jugo) {
        throw new ErrorApi('ESTADO_INVALIDO', 'Esta pareja ya jugó: no se puede reemplazar.');
      }
    });
    return aPareja(await this.repo.ver(nueva));
  }

  // CU-10: antes de empezar libera el lugar (RF-18); con el torneo en juego, pierde por W.O. lo que
  // le queda (SDD 4.7).
  async darDeBaja(duenoId: string, id: string, ahora = new Date()): Promise<void> {
    const torneoId = await this.delDueno(duenoId, id);
    if ((await this.torneos.ver(duenoId, torneoId, ahora)).estado === 'EN_JUEGO') {
      return this.fixture.retirar(torneoId, id, ahora);
    }
    await this.repo.cambiarEstado(id, torneoId, (actual, t) => {
      this.torneos.controlarAntesDeEmpezar(t, ahora);
      return estadoDeBaja(actual);
    });
  }

  // Jugadores del listado o nuevos que cumplen las reglas del torneo (RF-15).
  private async elegibles(
    duenoId: string,
    torneoId: string,
    jugadores: ParejaManual['jugadores'],
  ): Promise<({ id: string } | JugadorNuevo)[]> {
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
    return pareja.map((j) => ('id' in j ? { id: j.id } : j));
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

import { Injectable } from '@nestjs/common';
import {
  aIsoArgentina,
  type CuentaDueno,
  type Pagina,
  type PaginaPedido,
  type Suspension,
} from '@padelpro/shared';
import { ErrorApi } from '../../common/error-api';
import { TorneosService } from '../torneos/torneos.service';
import { AdminRepositorio, type CuentaFila } from './admin.repositorio';

const aCuenta = (f: CuentaFila): CuentaDueno => ({
  ...f,
  creadoEn: aIsoArgentina(f.creadoEn),
  suspendidoEn: f.suspendidoEn && aIsoArgentina(f.suspendidoEn),
});

@Injectable()
export class AdminService {
  constructor(
    private readonly repo: AdminRepositorio,
    private readonly torneos: TorneosService,
  ) {}

  async listar(pagina: PaginaPedido): Promise<Pagina<CuentaDueno>> {
    const { filas, total } = await this.repo.listar(pagina);
    return { data: filas.map(aCuenta), total, ...pagina };
  }

  // CU-17. Al reactivar, las inscripciones siguen cerradas: el dueño las vuelve a abrir.
  // shortcut: el cierre de inscripciones va después de la suspensión y fuera de su transacción;
  // si falla, repetir el pedido lo completa (EC-28).
  async cambiarSuspension(
    id: string,
    { suspendida }: Suspension,
    ahora = new Date(),
  ): Promise<CuentaDueno> {
    const cuenta = await this.repo.suspender(id, suspendida, ahora);
    if (!cuenta) throw new ErrorApi('NO_ENCONTRADO', 'No encontramos esa cuenta.');
    if (suspendida) await this.torneos.cerrarInscripcionesDe(id);
    return aCuenta(cuenta);
  }
}

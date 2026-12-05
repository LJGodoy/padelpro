import { estadoHttpPorCodigo, type CodigoError, type DetalleError } from '@padelpro/shared';

// Error previsto (EC-24): el filtro global lo convierte en el formato de docs/api.md seccion 3.
export class ErrorApi extends Error {
  readonly status: number;

  constructor(
    readonly codigo: CodigoError,
    mensaje: string,
    readonly detalles: DetalleError[] = [],
  ) {
    super(mensaje);
    this.status = estadoHttpPorCodigo[codigo];
  }
}

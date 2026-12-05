import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import type { RespuestaError } from '@padelpro/shared';
import { ErrorApi } from './error-api';
import { informarError } from './sentry';

// Tipos mínimos de express: no se instala @types/express por dos campos.
interface Peticion {
  method: string;
  path: string;
}
interface Respuesta {
  status(codigo: number): { json(cuerpo: unknown): void };
}

function aRespuesta(error: unknown): { status: number; cuerpo: RespuestaError } {
  const armar = (e: ErrorApi): { status: number; cuerpo: RespuestaError } => ({
    status: e.status,
    cuerpo: { error: { code: e.codigo, message: e.message, details: e.detalles } },
  });
  if (error instanceof ErrorApi) return armar(error);
  // Nest envuelve los fallos de body-parser (JSON mal formado, cuerpo demasiado grande) en una HttpException.
  if (error instanceof HttpException && [400, 413].includes(error.getStatus())) {
    return armar(new ErrorApi('VALIDACION', 'El cuerpo de la petición no es un JSON válido.'));
  }
  if (error instanceof HttpException && error.getStatus() === 404) {
    return armar(new ErrorApi('NO_ENCONTRADO', 'No existe lo que buscás.'));
  }
  return armar(
    new ErrorApi('ERROR_INTERNO', 'Ocurrió un error inesperado. Probá de nuevo más tarde.'),
  );
}

@Catch()
export class FiltroErrores implements ExceptionFilter {
  private readonly logger = new Logger(FiltroErrores.name);

  async catch(error: unknown, host: ArgumentsHost): Promise<void> {
    const { status, cuerpo } = aRespuesta(error);
    if (cuerpo.error.code === 'ERROR_INTERNO') {
      this.registrar(error, host);
      await informarError(error);
    }
    host.switchToHttp().getResponse<Respuesta>().status(status).json(cuerpo);
  }

  // EC-45: sin mensaje del error (puede traer datos), sin query string ni cuerpo; solo el tipo y las líneas de pila.
  private registrar(error: unknown, host: ArgumentsHost): void {
    const req = host.switchToHttp().getRequest<Peticion>();
    const nombre = error instanceof Error ? error.constructor.name : typeof error;
    const pila =
      error instanceof Error
        ? (error.stack ?? '')
            .split('\n')
            .filter((l) => l.trimStart().startsWith('at '))
            .join('\n')
        : '';
    this.logger.error(`${nombre} en ${req.method} ${req.path}`, pila);
  }
}

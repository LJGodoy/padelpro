import { ArgumentsHost } from '@nestjs/common';
import { Logger } from '@nestjs/common';
import * as Sentry from '@sentry/nestjs';
import { ErrorApi } from './error-api';
import { FiltroErrores } from './filtro-errores';

jest.mock('@sentry/nestjs', () => ({
  getClient: jest.fn(() => ({})),
  captureException: jest.fn(),
  flush: jest.fn(() => Promise.resolve(true)),
}));

describe('FiltroErrores y Sentry (EC-24)', () => {
  jest.spyOn(Logger.prototype, 'error').mockImplementation();
  const orden: string[] = [];
  const host = {
    switchToHttp: () => ({
      getRequest: () => ({ method: 'GET', path: '/x' }),
      getResponse: () => ({
        status: () => ({ json: () => orden.push('respuesta') }),
      }),
    }),
  } as unknown as ArgumentsHost;

  beforeEach(() => {
    orden.length = 0;
    jest.clearAllMocks();
    (Sentry.captureException as jest.Mock).mockImplementation(() => orden.push('captura'));
    (Sentry.flush as jest.Mock).mockImplementation(() => {
      orden.push('envio');
      return Promise.resolve(true);
    });
  });

  it('un error inesperado se informa y se espera el envío antes de responder', async () => {
    const error = new Error('x');
    await new FiltroErrores().catch(error, host);
    expect(Sentry.captureException).toHaveBeenCalledWith(error);
    expect(orden).toEqual(['captura', 'envio', 'respuesta']);
  });

  it('un error previsto no se informa', async () => {
    await new FiltroErrores().catch(new ErrorApi('CUPO_COMPLETO', 'x'), host);
    expect(Sentry.captureException).not.toHaveBeenCalled();
    expect(Sentry.flush).not.toHaveBeenCalled();
  });
});

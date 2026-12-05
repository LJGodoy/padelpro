import type { ErrorEvent } from '@sentry/nestjs';
import { limpiarEvento } from './sentry';

describe('limpiarEvento (EC-45)', () => {
  it('saca petición, usuario, migas, mensaje y variables, y deja tipo y pila', () => {
    const evento = {
      type: undefined,
      message: 'dni 30111222',
      logentry: { message: 'mail a@b.com' },
      transaction: 'GET /api/v1/jugadores/30111222',
      server_name: 'host-privado',
      request: {
        url: 'https://x.test/api/v1/a?dni=30111222',
        query_string: 'dni=30111222&tel=1155550000',
        cookies: { sesion: 'abc' },
        headers: { authorization: 'Bearer t', cookie: 'sesion=abc', 'x-forwarded-for': '1.2.3.4' },
        data: { password: 'secreta', email: 'a@b.com' },
      },
      user: { id: '1', email: 'a@b.com', ip_address: '1.2.3.4' },
      extra: { dni: '30111222' },
      breadcrumbs: [{ category: 'console', message: 'dni 30111222' }],
      exception: {
        values: [
          {
            type: 'TypeError',
            value: 'dni 30111222 mail a@b.com',
            stacktrace: {
              frames: [{ filename: 'a.js', function: 'f', vars: { dni: '30111222' } }],
            },
          },
        ],
      },
    } as unknown as ErrorEvent;

    const limpio = limpiarEvento(evento);

    expect(limpio).toEqual({
      type: undefined,
      exception: {
        values: [
          { type: 'TypeError', stacktrace: { frames: [{ filename: 'a.js', function: 'f' }] } },
        ],
      },
    });
    expect(JSON.stringify(limpio)).not.toMatch(/30111222|a@b\.com|1\.2\.3\.4|secreta|abc/);
  });
});

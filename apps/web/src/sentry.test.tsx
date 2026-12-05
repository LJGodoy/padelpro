import type { ErrorEvent } from '@sentry/react';
import { describe, expect, it } from 'vitest';
import { limpiarEvento } from './sentry';

describe('limpiarEvento (EC-45)', () => {
  it('saca petición, usuario, migas, mensaje y variables, y deja tipo y pila', () => {
    const evento = {
      message: 'dni 30111222',
      logentry: { message: 'mail a@b.com' },
      transaction: '/inscripcion/30111222',
      request: {
        url: 'https://x.test/inscripcion?dni=30111222#tel=1155550000',
        query_string: 'dni=30111222',
        cookies: { sesion: 'abc' },
        headers: { cookie: 'sesion=abc', 'user-agent': 'x', referer: 'https://x.test/?dni=1' },
        data: { password: 'secreta', email: 'a@b.com' },
      },
      user: { id: '1', email: 'a@b.com', ip_address: '1.2.3.4' },
      extra: { dni: '30111222' },
      breadcrumbs: [
        { category: 'fetch', data: { url: '/api/v1/jugadores?dni=30111222' } },
        { category: 'console', message: 'mail a@b.com' },
      ],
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
      exception: {
        values: [
          { type: 'TypeError', stacktrace: { frames: [{ filename: 'a.js', function: 'f' }] } },
        ],
      },
    });
    expect(JSON.stringify(limpio)).not.toMatch(/30111222|a@b\.com|1\.2\.3\.4|secreta|abc/);
  });
});

import { z } from '@padelpro/shared';
import { ErrorApi } from './error-api';
import { validar } from './validacion';

const esquema = z.object({
  nombre: z.string().min(2),
  edad: z.number().int(),
  jugadores: z.array(z.object({ dni: z.string().regex(/^\d{6,9}$/, 'DNI de 6 a 9 números.') })),
});

function falla(datos: unknown): ErrorApi {
  try {
    validar(esquema, datos);
  } catch (e) {
    return e as ErrorApi;
  }
  throw new Error('no falló');
}

describe('validar (EC-22)', () => {
  it('devuelve los datos válidos', () => {
    const d = { nombre: 'Ana', edad: 30, jugadores: [{ dni: '12345678' }] };
    expect(validar(esquema, d)).toEqual(d);
  });

  it('falla con VALIDACION, 400 y un detalle por campo', () => {
    const e = falla({ nombre: 'A', jugadores: [{ dni: 'x' }, { dni: '123456' }] });
    expect(e).toBeInstanceOf(ErrorApi);
    expect([e.codigo, e.status]).toEqual(['VALIDACION', 400]);
    expect(e.detalles).toEqual([
      { field: 'nombre', message: 'Tiene que tener al menos 2 caracteres.' },
      { field: 'edad', message: 'Es obligatorio.' },
      { field: 'jugadores.0.dni', message: 'DNI de 6 a 9 números.' },
    ]);
  });

  it('un cuerpo que no es objeto da un detalle de campo vacío', () => {
    expect(falla(null).detalles).toEqual([
      { field: '', message: 'El dato no es del tipo esperado.' },
    ]);
  });
});

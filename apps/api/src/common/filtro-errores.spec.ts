import { Body, Controller, Get, Logger, Post } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { respuestaErrorSchema } from '@padelpro/shared';
import { z } from '@padelpro/shared';
import { ErrorApi } from './error-api';
import { configurarApp } from './configurar-app';
import { PipeZod } from './validacion';

@Controller('prueba')
class PruebaController {
  @Post()
  crear(@Body(new PipeZod(z.object({ nombre: z.string() }))) b: { nombre: string }): unknown {
    return b;
  }
  @Get('previsto')
  previsto(): never {
    throw new ErrorApi('CUPO_COMPLETO', 'El torneo está completo.', [
      { field: 'torneoId', message: 'x' },
    ]);
  }
  @Get('roto')
  roto(): never {
    throw new Error('dni 30111222 mail a@b.com');
  }
}

describe('FiltroErrores (EC-24, EC-45)', () => {
  let url: string;
  let cerrar: () => Promise<void>;
  const errores = jest.spyOn(Logger.prototype, 'error').mockImplementation();

  beforeAll(async () => {
    const m = await Test.createTestingModule({ controllers: [PruebaController] }).compile();
    const app = m.createNestApplication();
    configurarApp(app);
    await app.listen(0);
    url = `${await app.getUrl()}/api/v1/prueba`;
    cerrar = () => app.close();
  });
  afterAll(() => cerrar());

  async function pedir(
    ruta: string,
    init?: RequestInit,
  ): Promise<{ status: number; cuerpo: unknown }> {
    const r = await fetch(url + ruta, init);
    return { status: r.status, cuerpo: await r.json() };
  }
  const json = { 'content-type': 'application/json' };

  it('un ErrorApi usa su código, su estado y su detalle', async () => {
    const { status, cuerpo } = await pedir('/previsto');
    expect(status).toBe(409);
    expect(respuestaErrorSchema.parse(cuerpo).error).toEqual({
      code: 'CUPO_COMPLETO',
      message: 'El torneo está completo.',
      details: [{ field: 'torneoId', message: 'x' }],
    });
  });

  it('un cuerpo inválido responde VALIDACION con el detalle del campo', async () => {
    const { status, cuerpo } = await pedir('', { method: 'POST', headers: json, body: '{}' });
    expect(status).toBe(400);
    expect(respuestaErrorSchema.parse(cuerpo).error.details).toEqual([
      { field: 'nombre', message: 'Es obligatorio.' },
    ]);
  });

  it('un JSON mal formado responde VALIDACION', async () => {
    const { status, cuerpo } = await pedir('', {
      method: 'POST',
      headers: json,
      body: '{"nombre":',
    });
    expect(status).toBe(400);
    expect(respuestaErrorSchema.parse(cuerpo).error.code).toBe('VALIDACION');
  });

  it('una ruta inexistente responde NO_ENCONTRADO', async () => {
    const r = await fetch(url.replace('/prueba', '/nada'));
    expect(r.status).toBe(404);
    expect(respuestaErrorSchema.parse(await r.json()).error.code).toBe('NO_ENCONTRADO');
  });

  it('un error inesperado responde ERROR_INTERNO sin detalles y no registra datos del error', async () => {
    const { status, cuerpo } = await pedir('/roto?dni=30111222');
    expect(status).toBe(500);
    expect(respuestaErrorSchema.parse(cuerpo).error).toMatchObject({
      code: 'ERROR_INTERNO',
      details: [],
    });
    expect(JSON.stringify(cuerpo)).not.toMatch(/30111222|a@b\.com/);
    const registrado = JSON.stringify(errores.mock.calls);
    expect(registrado).toContain('Error en GET /api/v1/prueba/roto');
    expect(registrado).not.toMatch(/30111222|a@b\.com/);
  });
});

import { Test } from '@nestjs/testing';
import { respuestaSaludSchema } from '@padelpro/shared';
import { configurarApp } from '../../common/configurar-app';
import { SistemaModule } from './sistema.module';

describe('GET /api/v1/salud', () => {
  it('responde 200 con estado ok', async () => {
    const modulo = await Test.createTestingModule({ imports: [SistemaModule] }).compile();
    const app = modulo.createNestApplication();
    configurarApp(app);
    await app.listen(0);

    const respuesta = await fetch(`${await app.getUrl()}/api/v1/salud`);

    expect(respuesta.status).toBe(200);
    expect(respuestaSaludSchema.parse(await respuesta.json())).toEqual({ estado: 'ok' });
    await app.close();
  });
});

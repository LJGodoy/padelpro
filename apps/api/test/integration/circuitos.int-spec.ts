import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  circuitoSchema,
  complejoSchema,
  respuestaErrorSchema,
  sesionSchema,
  z,
} from '@padelpro/shared';
import { PrismaClient } from '@prisma/client';
import { AppModule } from '../../src/app.module';
import { configurarApp } from '../../src/common/configurar-app';

// Contra padelpro_test. Datos inventados.
process.env.JWT_ACCESS_SECRET = 'secreto-de-prueba';

const prisma = new PrismaClient();
let app: INestApplication;
let base: string;

interface Resultado {
  status: number;
  cuerpo: unknown;
}

async function pedir(
  metodo: string,
  ruta: string,
  credencial?: string,
  cuerpo?: unknown,
): Promise<Resultado> {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (credencial) headers.authorization = `Bearer ${credencial}`;
  const r = await fetch(`${base}${ruta}`, {
    method: metodo,
    headers,
    body: cuerpo === undefined || metodo === 'GET' ? undefined : JSON.stringify(cuerpo),
  });
  const texto = await r.text();
  return { status: r.status, cuerpo: texto ? JSON.parse(texto) : undefined };
}

async function dueno(email: string): Promise<string> {
  const r = await pedir('POST', '/auth/registro', undefined, {
    nombre: 'Ana',
    apellido: 'Inventada',
    email,
    password: 'clave-segura-1',
  });
  return sesionSchema.parse(r.cuerpo).accessToken;
}

const codigo = (r: Resultado): string => respuestaErrorSchema.parse(r.cuerpo).error.code;
const circuito = (nombre: string, tipoCategoria = 'PURA', valorCategoria = 4): object => ({
  nombre,
  tipo: 'MASCULINO',
  tipoCategoria,
  valorCategoria,
});

let ana: string;
let beto: string;

beforeAll(async () => {
  const modulo = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = modulo.createNestApplication();
  configurarApp(app);
  await app.listen(0);
  base = `${await app.getUrl()}/api/v1`;
});

beforeEach(async () => {
  await prisma.$executeRawUnsafe('TRUNCATE usuarios CASCADE');
  await prisma.$executeRawUnsafe('TRUNCATE intentos');
  ana = await dueno('ana@ejemplo.test');
  beto = await dueno('beto@ejemplo.test');
});

afterAll(async () => {
  await prisma.$executeRawUnsafe('TRUNCATE usuarios CASCADE');
  await prisma.$executeRawUnsafe('TRUNCATE intentos');
  await prisma.$disconnect();
  await app.close();
});

describe('sin sesión', () => {
  it.each([
    ['GET', '/circuitos'],
    ['POST', '/circuitos'],
    ['PATCH', '/circuitos/00000000-0000-4000-8000-000000000000'],
    ['GET', '/complejos'],
    ['POST', '/complejos'],
    ['PATCH', '/complejos/00000000-0000-4000-8000-000000000000'],
    ['POST', '/complejos/00000000-0000-4000-8000-000000000000/canchas'],
  ])('%s %s responde 401 NO_AUTENTICADO', async (metodo, ruta) => {
    const r = await pedir(metodo, ruta, undefined, {});
    expect(r.status).toBe(401);
    expect(codigo(r)).toBe('NO_AUTENTICADO');
  });
});

describe('circuitos', () => {
  it('crea (201) y lista solo los propios', async () => {
    const creado = await pedir('POST', '/circuitos', ana, circuito('Liga Norte', 'SUMA', 12));
    expect(creado.status).toBe(201);
    expect(circuitoSchema.parse(creado.cuerpo)).toMatchObject({
      nombre: 'Liga Norte',
      slug: 'liga-norte',
      tipo: 'MASCULINO',
      tipoCategoria: 'SUMA',
      valorCategoria: 12,
    });
    await pedir('POST', '/circuitos', beto, circuito('Liga Sur'));

    const deAna = await pedir('GET', '/circuitos', ana);
    expect(deAna.status).toBe(200);
    expect(
      z
        .array(circuitoSchema)
        .parse(deAna.cuerpo)
        .map((c) => c.nombre),
    ).toEqual(['Liga Norte']);
    expect(
      z.array(circuitoSchema).parse((await pedir('GET', '/circuitos', beto)).cuerpo),
    ).toHaveLength(1);
  });

  it('un dueño no puede editar el circuito de otro: responde como si no existiera', async () => {
    const { id } = circuitoSchema.parse(
      (await pedir('POST', '/circuitos', ana, circuito('Mío'))).cuerpo,
    );
    const r = await pedir('PATCH', `/circuitos/${id}`, beto, { nombre: 'Robado' });
    expect(r.status).toBe(404);
    expect(codigo(r)).toBe('NO_ENCONTRADO');
    const inexistente = await pedir(
      'PATCH',
      '/circuitos/00000000-0000-4000-8000-000000000000',
      beto,
      {
        nombre: 'X',
      },
    );
    expect(inexistente.cuerpo).toEqual(r.cuerpo);
    expect((await prisma.circuito.findUniqueOrThrow({ where: { id } })).nombre).toBe('Mío');
  });

  it.each([
    ['PURA', 0, false],
    ['PURA', 1, true],
    ['PURA', 8, true],
    ['PURA', 9, false],
    ['SUMA', 1, false],
    ['SUMA', 2, true],
    ['SUMA', 16, true],
    ['SUMA', 17, false],
  ])('RN-01: categoría %s con valor %i, aceptada: %s', async (tipo, valor, aceptada) => {
    const r = await pedir('POST', '/circuitos', ana, circuito('Circuito', tipo, valor));
    expect(r.status).toBe(aceptada ? 201 : 400);
    if (!aceptada) expect(codigo(r)).toBe('VALIDACION');
  });

  it('con datos inválidos responde VALIDACION', async () => {
    const sinTipo = { nombre: 'A', tipoCategoria: 'PURA', valorCategoria: 4 };
    const tipoLibre = { ...circuito('A'), tipo: 'LIBRE' };
    for (const cuerpo of [
      {},
      circuito(''),
      circuito('x'.repeat(101)),
      circuito('A', 'OTRA', 3),
      sinTipo,
      tipoLibre,
    ]) {
      const r = await pedir('POST', '/circuitos', ana, cuerpo);
      expect(r.status).toBe(400);
      expect(codigo(r)).toBe('VALIDACION');
    }
    expect(codigo(await pedir('PATCH', '/circuitos/no-es-uuid', ana, { nombre: 'A' }))).toBe(
      'VALIDACION',
    );
  });

  it('arma el slug sin acentos y le suma un número si ya existe (también entre dueños)', async () => {
    const slug = async (token: string, nombre: string): Promise<string> =>
      circuitoSchema.parse((await pedir('POST', '/circuitos', token, circuito(nombre))).cuerpo)
        .slug;
    expect(await slug(ana, '  Copa Ñandú: Año 2ª Edición!  ')).toBe('copa-nandu-ano-2-edicion');
    expect(await slug(ana, 'Liga Única')).toBe('liga-unica');
    expect(await slug(ana, 'liga unica')).toBe('liga-unica-2');
    expect(await slug(beto, 'LIGA ÚNICA')).toBe('liga-unica-3');
    expect(await slug(ana, '¡¡¡')).toBe('circuito');
  });

  it('dos altas simultáneas con el mismo nombre obtienen slugs distintos', async () => {
    const rs = await Promise.all(
      Array.from({ length: 4 }, (_, i) =>
        pedir('POST', '/circuitos', i % 2 ? ana : beto, circuito('Duelo')),
      ),
    );
    expect(rs.map((r) => r.status)).toEqual([201, 201, 201, 201]);
    const slugs = rs.map((r) => circuitoSchema.parse(r.cuerpo).slug);
    expect(new Set(slugs).size).toBe(4);
  });

  it('el tipo es femenino, masculino o mixto y se devuelve al crear y al listar', async () => {
    for (const tipo of ['FEMENINO', 'MASCULINO', 'MIXTO']) {
      const r = await pedir('POST', '/circuitos', ana, { ...circuito(`Circuito ${tipo}`), tipo });
      expect([r.status, circuitoSchema.parse(r.cuerpo).tipo]).toEqual([201, tipo]);
    }
    const lista = z.array(circuitoSchema).parse((await pedir('GET', '/circuitos', ana)).cuerpo);
    expect(lista.map((c) => c.tipo)).toEqual(['FEMENINO', 'MASCULINO', 'MIXTO']);
  });

  it('al editar cambia el nombre pero no el slug, el tipo ni la categoría', async () => {
    const { id } = circuitoSchema.parse(
      (await pedir('POST', '/circuitos', ana, circuito('Nombre Viejo', 'SUMA', 10))).cuerpo,
    );
    const r = await pedir('PATCH', `/circuitos/${id}`, ana, {
      nombre: 'Nombre Nuevo',
      tipo: 'MIXTO',
      tipoCategoria: 'PURA',
      valorCategoria: 1,
    });
    expect(r.status).toBe(200);
    expect(circuitoSchema.parse(r.cuerpo)).toMatchObject({
      nombre: 'Nombre Nuevo',
      slug: 'nombre-viejo',
      tipo: 'MASCULINO',
      tipoCategoria: 'SUMA',
      valorCategoria: 10,
    });
  });
});

describe('complejos y canchas', () => {
  const nuevo = async (
    token: string,
    nombre = 'Club Central',
  ): Promise<z.infer<typeof complejoSchema>> =>
    complejoSchema.parse(
      (await pedir('POST', '/complejos', token, { nombre, direccion: 'Calle Falsa 123' })).cuerpo,
    );

  it('crea (201) con lista de canchas vacía y lista solo los propios, con sus canchas', async () => {
    const r = await pedir('POST', '/complejos', ana, {
      nombre: ' Club Central ',
      direccion: 'Calle 1',
    });
    expect(r.status).toBe(201);
    const complejo = complejoSchema.parse(r.cuerpo);
    expect(complejo).toMatchObject({ nombre: 'Club Central', direccion: 'Calle 1', canchas: [] });
    await pedir('POST', `/complejos/${complejo.id}/canchas`, ana, { nombre: 'Cancha 1' });
    await nuevo(beto, 'Club Ajeno');

    const lista = await pedir('GET', '/complejos', ana);
    expect(lista.status).toBe(200);
    const complejos = z.array(complejoSchema).parse(lista.cuerpo);
    expect(complejos).toHaveLength(1);
    expect(complejos[0].canchas.map((c) => c.nombre)).toEqual(['Cancha 1']);
  });

  it('un dueño no puede editar ni agregar canchas a un complejo de otro', async () => {
    const { id } = await nuevo(ana);
    const editar = await pedir('PATCH', `/complejos/${id}`, beto, {
      nombre: 'Robado',
      direccion: 'X',
    });
    expect(editar.status).toBe(404);
    expect(codigo(editar)).toBe('NO_ENCONTRADO');
    const cancha = await pedir('POST', `/complejos/${id}/canchas`, beto, { nombre: 'Cancha 9' });
    expect(cancha.status).toBe(404);
    expect(codigo(cancha)).toBe('NO_ENCONTRADO');
    const inexistente = await pedir(
      'POST',
      '/complejos/00000000-0000-4000-8000-000000000000/canchas',
      beto,
      { nombre: 'Cancha 9' },
    );
    expect(inexistente.cuerpo).toEqual(cancha.cuerpo);
    expect((await prisma.complejo.findUniqueOrThrow({ where: { id } })).nombre).toBe(
      'Club Central',
    );
    expect(await prisma.cancha.count()).toBe(0);
  });

  it('edita nombre y dirección', async () => {
    const { id } = await nuevo(ana);
    const r = await pedir('PATCH', `/complejos/${id}`, ana, {
      nombre: 'Club Nuevo',
      direccion: 'Otra 5',
    });
    expect(r.status).toBe(200);
    expect(complejoSchema.parse(r.cuerpo)).toMatchObject({
      nombre: 'Club Nuevo',
      direccion: 'Otra 5',
    });
  });

  it('una cancha repetida en el complejo da VALIDACION; en otro complejo se acepta', async () => {
    const a = await nuevo(ana, 'A');
    const b = await nuevo(ana, 'B');
    expect(
      (await pedir('POST', `/complejos/${a.id}/canchas`, ana, { nombre: 'Cancha 1' })).status,
    ).toBe(201);
    const repetida = await pedir('POST', `/complejos/${a.id}/canchas`, ana, { nombre: 'Cancha 1' });
    expect(repetida.status).toBe(400);
    expect(respuestaErrorSchema.parse(repetida.cuerpo).error.details[0].field).toBe('nombre');
    expect(
      (await pedir('POST', `/complejos/${b.id}/canchas`, ana, { nombre: 'Cancha 1' })).status,
    ).toBe(201);
  });

  it('dos complejos con el mismo nombre se aceptan', async () => {
    await nuevo(ana);
    expect(
      (await pedir('POST', '/complejos', ana, { nombre: 'Club Central', direccion: 'Otra' }))
        .status,
    ).toBe(201);
  });

  it('con datos inválidos responde VALIDACION', async () => {
    const { id } = await nuevo(ana);
    const casos: Array<[string, string, unknown]> = [
      ['POST', '/complejos', { nombre: 'A' }],
      ['POST', '/complejos', { nombre: 'A', direccion: 'x'.repeat(201) }],
      ['PATCH', `/complejos/${id}`, { nombre: '', direccion: 'B' }],
      ['POST', `/complejos/${id}/canchas`, { nombre: '' }],
      ['POST', `/complejos/${id}/canchas`, { nombre: 'x'.repeat(51) }],
      ['POST', '/complejos/no-es-uuid/canchas', { nombre: 'C' }],
    ];
    for (const [metodo, ruta, cuerpo] of casos) {
      const r = await pedir(metodo, ruta, ana, cuerpo);
      expect([r.status, codigo(r)]).toEqual([400, 'VALIDACION']);
    }
  });
});

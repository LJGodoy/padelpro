import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  aIsoArgentina,
  cambioCategoriaSchema,
  circuitoSchema,
  complejoSchema,
  jugadorSchema,
  paginaDe,
  respuestaErrorSchema,
  sesionSchema,
  torneoSchema,
  z,
} from '@padelpro/shared';
import { PrismaClient } from '@prisma/client';
import { AppModule } from '../../src/app.module';
import { configurarApp } from '../../src/common/configurar-app';

// P-08, listado de jugadores (RF-21, RF-22, RN-12) contra padelpro_test. Datos inventados.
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
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
  const texto = await r.text();
  return { status: r.status, cuerpo: texto ? JSON.parse(texto) : undefined };
}

const error = (r: Resultado): [number, string] => [
  r.status,
  respuestaErrorSchema.parse(r.cuerpo).error.code,
];

const DIA = 86_400_000;
const enDias = (dias: number, horas = 0): string =>
  aIsoArgentina(new Date(Math.floor(Date.now() / DIA) * DIA + dias * DIA + horas * 3_600_000));

async function dueno(email: string): Promise<{ token: string; id: string }> {
  const r = await pedir('POST', '/auth/registro', undefined, {
    nombre: 'Ana',
    apellido: 'Inventada',
    email,
    password: 'clave-segura-1',
  });
  const s = sesionSchema.parse(r.cuerpo);
  return { token: s.accessToken, id: s.usuario.id };
}

async function jugador(
  duenoId: string,
  dni: string,
  datos: { nombre?: string; apellido?: string; categoria?: number } = {},
): Promise<string> {
  const j = await prisma.jugador.create({
    data: {
      duenoId,
      dni,
      nombre: datos.nombre ?? 'Juan',
      apellido: datos.apellido ?? 'Inventado',
      sexo: 'MASCULINO',
      categoria: datos.categoria ?? 7,
      telefono: '11 5555-0000',
    },
  });
  return j.id;
}

const listaSchema = paginaDe(jugadorSchema);
let ana: { token: string; id: string };
let beto: { token: string; id: string };

beforeAll(async () => {
  const modulo = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = modulo.createNestApplication();
  configurarApp(app);
  await app.listen(0);
  base = `${await app.getUrl()}/api/v1`;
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

describe('GET /jugadores', () => {
  it('RF-21: busca por nombre, apellido o DNI solo en el listado del dueño, por página', async () => {
    await jugador(ana.id, '20000001', { nombre: 'Lucía', apellido: 'Gómez' });
    await jugador(ana.id, '20000002', { nombre: 'Pedro', apellido: 'Alvarez' });
    await jugador(ana.id, '30000003', { nombre: 'Pedro', apellido: 'Gómez' });
    await jugador(beto.id, '20000001', { nombre: 'Lucía', apellido: 'Gómez' });

    const buscar = async (q: string): Promise<string[]> => {
      const r = await pedir('GET', `/jugadores?buscar=${encodeURIComponent(q)}`, ana.token);
      expect(r.status).toBe(200);
      return listaSchema.parse(r.cuerpo).data.map((j) => j.dni);
    };
    expect(await buscar('gómez')).toEqual(['20000001', '30000003']);
    expect(await buscar('pedro gómez')).toEqual(['30000003']);
    expect(await buscar('2000')).toEqual(['20000002', '20000001']);

    const pagina = await pedir('GET', '/jugadores?page=2&pageSize=2', ana.token);
    expect(listaSchema.parse(pagina.cuerpo)).toMatchObject({ total: 3, page: 2, pageSize: 2 });
    expect(listaSchema.parse(pagina.cuerpo).data).toHaveLength(1);
    expect(error(await pedir('GET', '/jugadores?page=0', ana.token))).toEqual([400, 'VALIDACION']);
  });
});

describe('PATCH /jugadores/{id}', () => {
  it('RN-12: cambiar la categoría no cambia inscripciones ni puntos, ni el mismo DNI en otro dueño', async () => {
    const delAna = await jugador(ana.id, '40000001', { categoria: 6 });
    const companero = await jugador(ana.id, '40000002');
    const deBeto = await jugador(beto.id, '40000001', { categoria: 6 });

    // Un torneo anterior de Ana, con su pareja confirmada y los puntos ya sumados.
    const circuitoId = circuitoSchema.parse(
      (
        await pedir('POST', '/circuitos', ana.token, {
          nombre: 'Liga',
          tipoCategoria: 'PURA',
          valorCategoria: 6,
        })
      ).cuerpo,
    ).id;
    const complejoId = complejoSchema.parse(
      (await pedir('POST', '/complejos', ana.token, { nombre: 'Club', direccion: 'Calle 1' }))
        .cuerpo,
    ).id;
    await pedir('POST', `/complejos/${complejoId}/canchas`, ana.token, { nombre: 'Cancha 1' });
    const torneoId = torneoSchema.parse(
      (
        await pedir('POST', '/torneos', ana.token, {
          circuitoId,
          complejoId,
          nombre: 'Apertura',
          tipo: 'MASCULINO',
          cupoParejas: 3,
          inscripcionCierraEn: enDias(10),
          jornadas: [{ inicio: enDias(20, 12), fin: enDias(20, 21) }],
        })
      ).cuerpo,
    ).id;
    const pareja = await prisma.pareja.create({
      data: {
        torneoId,
        origen: 'LINK',
        estado: 'CONFIRMADA',
        jugadores: {
          create: [
            { jugadorId: delAna, posicion: 1, pago: true },
            { jugadorId: companero, posicion: 2 },
          ],
        },
      },
    });
    await prisma.puntaje.create({
      data: { torneoId, jugadorId: delAna, anio: 2026, instancia: 'CAMPEON', puntos: 100 },
    });

    const r = await pedir('PATCH', `/jugadores/${delAna}`, ana.token, {
      categoria: 4,
      telefono: '11 4444-0000',
    });
    expect(r.status).toBe(200);
    expect(jugadorSchema.parse(r.cuerpo)).toMatchObject({
      id: delAna,
      dni: '40000001',
      categoria: 4,
      telefono: '11 4444-0000',
    });

    const inscripta = await prisma.pareja.findUniqueOrThrow({
      where: { id: pareja.id },
      include: { jugadores: { orderBy: { posicion: 'asc' } } },
    });
    expect(inscripta.estado).toBe('CONFIRMADA');
    expect(inscripta.jugadores.map((j) => [j.jugadorId, j.pago])).toEqual([
      [delAna, true],
      [companero, false],
    ]);
    expect(await prisma.puntaje.findMany({ where: { jugadorId: delAna } })).toMatchObject([
      { torneoId, puntos: 100, instancia: 'CAMPEON' },
    ]);
    expect((await prisma.jugador.findUniqueOrThrow({ where: { id: deBeto } })).categoria).toBe(6);
    expect(await prisma.cambioCategoria.count({ where: { jugadorId: deBeto } })).toBe(0);

    // RF-22: el historial guarda anterior, nueva, fecha y quién; sin cambio de categoría, nada.
    await pedir('PATCH', `/jugadores/${delAna}`, ana.token, { categoria: 4, nombre: 'Juana' });
    await pedir('PATCH', `/jugadores/${delAna}`, ana.token, { categoria: 5 });
    const historial = await pedir('GET', `/jugadores/${delAna}/categorias`, ana.token);
    expect(historial.status).toBe(200);
    const cambios = z.array(cambioCategoriaSchema).parse(historial.cuerpo);
    expect(cambios.map((c) => [c.categoriaAnterior, c.categoriaNueva, c.cambiadaPor])).toEqual([
      [4, 5, 'Ana Inventada'],
      [6, 4, 'Ana Inventada'],
    ]);
    expect(cambios[0].cambiadaEn).toMatch(/-03:00$/);
  });

  it('EC-25 y validación: jugador de otro dueño, inexistente o datos inválidos', async () => {
    const deBeto = await jugador(beto.id, '50000001');
    expect(
      error(await pedir('PATCH', `/jugadores/${deBeto}`, ana.token, { categoria: 3 })),
    ).toEqual([404, 'NO_ENCONTRADO']);
    expect(error(await pedir('GET', `/jugadores/${deBeto}/categorias`, ana.token))).toEqual([
      404,
      'NO_ENCONTRADO',
    ]);
    expect(
      error(await pedir('PATCH', `/jugadores/${crypto.randomUUID()}`, ana.token, { categoria: 3 })),
    ).toEqual([404, 'NO_ENCONTRADO']);
    expect((await prisma.jugador.findUniqueOrThrow({ where: { id: deBeto } })).categoria).toBe(7);
    const delAna = await jugador(ana.id, '50000002');
    expect(
      error(await pedir('PATCH', `/jugadores/${delAna}`, ana.token, { categoria: 9 })),
    ).toEqual([400, 'VALIDACION']);
  });
});

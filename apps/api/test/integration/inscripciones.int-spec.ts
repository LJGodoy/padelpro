import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  aIsoArgentina,
  circuitoSchema,
  complejoSchema,
  inscripcionRespuestaSchema,
  jugadorEncontradoSchema,
  respuestaErrorSchema,
  sesionSchema,
  torneoPublicoSchema,
  torneoSchema,
  z,
} from '@padelpro/shared';
import { PrismaClient, type Prisma } from '@prisma/client';
import { AppModule } from '../../src/app.module';
import { configurarApp } from '../../src/common/configurar-app';
import { InscripcionesRepositorio } from '../../src/modules/inscripciones/inscripciones.repositorio';
import { jpegDePrueba } from '../jpeg-de-prueba';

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
  const binario = Buffer.isBuffer(cuerpo);
  if (binario) headers['content-type'] = 'image/jpeg';
  const r = await fetch(`${base}${ruta}`, {
    method: metodo,
    headers,
    body:
      cuerpo === undefined ? undefined : binario ? new Uint8Array(cuerpo) : JSON.stringify(cuerpo),
  });
  const texto = await r.text();
  return { status: r.status, cuerpo: texto ? JSON.parse(texto) : undefined };
}

const error = (r: Resultado): [number, string] => [
  r.status,
  respuestaErrorSchema.parse(r.cuerpo).error.code,
];
const campos = (r: Resultado): string[] =>
  respuestaErrorSchema.parse(r.cuerpo).error.details.map((d) => d.field);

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

let ana: { token: string; id: string };
let beto: { token: string; id: string };
// Códigos públicos de los torneos de Ana, creados una vez.
const codigos: Record<string, string> = {};
let abiertoId: string;
let bannerId: string;
const banner = jpegDePrueba(800);

async function nuevoTorneo(
  circuitoId: string,
  complejoId: string,
  canchaIds: string[],
  extra: object,
): Promise<{ id: string; codigo: string }> {
  const creado = await pedir('POST', '/torneos', ana.token, {
    circuitoId,
    complejoId,
    canchaIds,
    nombre: 'Apertura',
    cupoParejas: 3,
    inscripcionCierraEn: enDias(10),
    jornadas: [{ inicio: enDias(20, 12), fin: enDias(20, 21) }],
    ...extra,
  });
  const { id } = torneoSchema.parse(creado.cuerpo);
  const abierto = await pedir('POST', `/torneos/${id}/abrir-inscripcion`, ana.token, {});
  return { id, codigo: torneoSchema.parse(abierto.cuerpo).codigoPublico ?? '' };
}

// Los dueños, circuitos y torneos se crean una vez. Entre pruebas solo se borran jugadores,
// parejas e intentos, con DELETE (TRUNCATE por prueba vuelve inestable la base de Docker).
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

  const circuito = async (
    tipoCategoria: string,
    valorCategoria: number,
    tipo = 'MASCULINO',
  ): Promise<string> =>
    circuitoSchema.parse(
      (
        await pedir('POST', '/circuitos', ana.token, {
          nombre: 'Liga',
          tipo,
          tipoCategoria,
          valorCategoria,
        })
      ).cuerpo,
    ).id;
  const complejo = async (nombre: string): Promise<{ id: string; cancha: string }> => {
    const { id } = complejoSchema.parse(
      (await pedir('POST', '/complejos', ana.token, { nombre, direccion: `${nombre} 123` })).cuerpo,
    );
    const r = await pedir('POST', `/complejos/${id}/canchas`, ana.token, { nombre: 'Cancha 1' });
    return { id, cancha: z.object({ id: z.string() }).parse(r.cuerpo).id };
  };
  const pura7 = await circuito('PURA', 7);
  const pura7Femenino = await circuito('PURA', 7, 'FEMENINO');
  const suma9 = await circuito('SUMA', 9);
  const sede = await complejo('Club Sede');
  const otro = await complejo('Club Anexo');
  const ambas = [sede.cancha, otro.cancha];

  const abierto = await nuevoTorneo(pura7, sede.id, ambas, {});
  codigos.abierto = abierto.codigo;
  abiertoId = abierto.id;
  const subido = await pedir('PUT', `/torneos/${abierto.id}/banner`, ana.token, banner);
  bannerId = torneoSchema.parse(subido.cuerpo).bannerId ?? '';
  codigos.femenino = (await nuevoTorneo(pura7Femenino, sede.id, ambas, {})).codigo;
  codigos.suma = (await nuevoTorneo(suma9, sede.id, ambas, {})).codigo;

  const forzado = async (data: Prisma.TorneoUpdateInput): Promise<string> => {
    const t = await nuevoTorneo(pura7, sede.id, ambas, {});
    await prisma.torneo.update({ where: { id: t.id }, data });
    return t.codigo;
  };
  codigos.cerrado = await forzado({ estado: 'INSCRIPCION_CERRADA' });
  codigos.vencido = await forzado({ inscripcionCierraEn: new Date(Date.now() - 60_000) });
  codigos.borrador = await forzado({ estado: 'BORRADOR' });
  codigos.cancelado = await forzado({ estado: 'CANCELADO' });
});

beforeEach(async () => {
  await prisma.parejaJugador.deleteMany();
  await prisma.pareja.deleteMany();
  await prisma.jugador.deleteMany();
  await prisma.$executeRawUnsafe('DELETE FROM intentos');
});

afterAll(async () => {
  await prisma.$executeRawUnsafe('TRUNCATE usuarios CASCADE');
  await prisma.$executeRawUnsafe('TRUNCATE intentos');
  await prisma.$disconnect();
  await app.close();
});

type Sexo = 'FEMENINO' | 'MASCULINO';

// Jugador ya cargado en el listado de un dueño.
async function enListado(
  duenoId: string,
  dni: string,
  categoria = 7,
  sexo: Sexo = 'MASCULINO',
  apellido = 'Gómez',
): Promise<string> {
  const j = await prisma.jugador.create({
    data: { duenoId, dni, nombre: 'Juan', apellido, sexo, categoria, telefono: '1155550000' },
  });
  return j.id;
}

const yaJugue = (dni: string): object => ({ tipo: 'YA_JUGUE', dni });
const nuevo = (dni: string, extra: object = {}): object => ({
  tipo: 'SOY_NUEVO',
  nombre: 'Pedro',
  apellido: 'Inventado',
  dni,
  sexo: 'MASCULINO',
  categoria: 7,
  telefono: '11 5555-0001',
  ...extra,
});

const inscribir = (codigo: string, ...jugadores: object[]): Promise<Resultado> =>
  pedir('POST', `/publico/torneos/${codigo}/parejas`, undefined, { jugadores });
const buscar = (codigo: string, dni: string): Promise<Resultado> =>
  pedir('POST', `/publico/torneos/${codigo}/buscar-jugador`, undefined, { dni });

describe('GET /publico/torneos/{codigo}', () => {
  it('muestra la portada sin sesión, con las sedes y sin datos de los inscriptos', async () => {
    await enListado(ana.id, '30111222');
    expect((await inscribir(codigos.abierto, yaJugue('30111222'), nuevo('30111333'))).status).toBe(
      201,
    );
    const r = await pedir('GET', `/publico/torneos/${codigos.abierto}`);
    expect(r.status).toBe(200);
    const t = torneoPublicoSchema.parse(r.cuerpo);
    expect(t).toMatchObject({
      nombre: 'Apertura',
      tipo: 'MASCULINO',
      estado: 'INSCRIPCION_ABIERTA',
      circuito: { tipoCategoria: 'PURA', valorCategoria: 7 },
      complejo: { nombre: 'Club Sede', direccion: 'Club Sede 123' },
      otrosComplejos: [{ nombre: 'Club Anexo', direccion: 'Club Anexo 123' }],
      cupoParejas: 3,
      parejasConfirmadas: 0,
      bannerId,
      fixture: null,
    });
    expect(Object.keys(r.cuerpo as object).sort()).toEqual(
      Object.keys(torneoPublicoSchema.shape).sort(),
    );
    const texto = JSON.stringify(r.cuerpo);
    for (const dato of ['30111222', '30111333', 'Gómez', '1155550000', ana.id]) {
      expect(texto).not.toContain(dato);
    }
  });

  it('ADR-06: pasada la fecha de cierre se muestra con la inscripción cerrada', async () => {
    const r = await pedir('GET', `/publico/torneos/${codigos.vencido}`);
    expect(torneoPublicoSchema.parse(r.cuerpo).estado).toBe('INSCRIPCION_CERRADA');
  });

  it('un torneo en borrador o un código inexistente responden 404 NO_ENCONTRADO', async () => {
    expect(error(await pedir('GET', `/publico/torneos/${codigos.borrador}`))).toEqual([
      404,
      'NO_ENCONTRADO',
    ]);
    expect(error(await pedir('GET', '/publico/torneos/no-existe'))).toEqual([404, 'NO_ENCONTRADO']);
  });
});

describe('GET /publico/banners/{id}', () => {
  it('sirve el JPEG con su tipo y una copia que no vence', async () => {
    const r = await fetch(`${base}/publico/banners/${bannerId}`);
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toBe('image/jpeg');
    expect(r.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
    expect(Buffer.from(await r.arrayBuffer()).equals(banner)).toBe(true);
  });

  it('un id inexistente responde 404 sin copia permanente; uno mal formado, 400', async () => {
    const r = await fetch(`${base}/publico/banners/00000000-0000-4000-8000-000000000000`);
    expect(r.headers.get('cache-control') ?? '').not.toContain('immutable');
    expect(error({ status: r.status, cuerpo: await r.json() })).toEqual([404, 'NO_ENCONTRADO']);
    expect(error(await pedir('GET', '/publico/banners/abc'))).toEqual([400, 'VALIDACION']);
  });
});

describe('POST /publico/torneos/{codigo}/buscar-jugador', () => {
  it('RF-12: devuelve solo el nombre y la inicial del apellido', async () => {
    await enListado(ana.id, '30111222', 7, 'MASCULINO', 'gómez');
    const r = await buscar(codigos.abierto, '30111222');
    expect(r.status).toBe(200);
    expect(r.cuerpo).toEqual({ nombre: 'Juan', inicialApellido: 'G' });
    expect(jugadorEncontradoSchema.parse(r.cuerpo).inicialApellido).toHaveLength(1);
  });

  it('RN-12: no encuentra jugadores del listado de otro dueño', async () => {
    await enListado(beto.id, '30999888');
    const r = await buscar(codigos.abierto, '30999888');
    expect([...error(r), campos(r)]).toEqual([404, 'NO_ENCONTRADO', ['dni']]);
  });

  it('con la inscripción cerrada responde INSCRIPCION_CERRADA; con un DNI mal escrito, VALIDACION', async () => {
    await enListado(ana.id, '30111222');
    expect(error(await buscar(codigos.cerrado, '30111222'))).toEqual([409, 'INSCRIPCION_CERRADA']);
    expect(error(await buscar(codigos.abierto, '30.111.222'))).toEqual([400, 'VALIDACION']);
    expect(error(await buscar('no-existe', '30111222'))).toEqual([404, 'NO_ENCONTRADO']);
  });

  it('ADR-10: a la búsqueda número 11 en 15 minutos responde DEMASIADAS_PETICIONES', async () => {
    for (let i = 0; i < 10; i++) {
      expect((await buscar(codigos.abierto, `4000000${i}`)).status).toBe(404);
    }
    expect(error(await buscar(codigos.abierto, '40000010'))).toEqual([
      429,
      'DEMASIADAS_PETICIONES',
    ]);
  });
});

describe('POST /publico/torneos/{codigo}/parejas', () => {
  it('RN-11 y RF-21: inscribe una pareja anotada y sin confirmar, y agrega al nuevo al listado del dueño', async () => {
    const juan = await enListado(ana.id, '30111222');
    const r = await inscribir(
      codigos.abierto,
      yaJugue('30111222'),
      nuevo('30111333', { categoria: 8 }),
    );
    expect(r.status).toBe(201);
    const { parejaId, listaDeEspera } = inscripcionRespuestaSchema.parse(r.cuerpo);
    expect(listaDeEspera).toBe(false);
    const pareja = await prisma.pareja.findUniqueOrThrow({
      where: { id: parejaId },
      include: { jugadores: { orderBy: { posicion: 'asc' }, include: { jugador: true } } },
    });
    expect(pareja).toMatchObject({ origen: 'LINK', estado: 'ANOTADA' });
    expect(pareja.jugadores.map((j) => j.jugadorId)[0]).toBe(juan);
    expect(pareja.jugadores[1].jugador).toMatchObject({
      duenoId: ana.id,
      dni: '30111333',
      categoria: 8,
      telefono: '11 5555-0001',
    });
  });

  it('RF-30: con el cupo completo se anota igual y la respuesta avisa la lista de espera', async () => {
    for (let i = 0; i < 3; i++) {
      const r = await inscribir(codigos.abierto, nuevo(`5000000${i}`), nuevo(`5100000${i}`));
      await prisma.pareja.update({
        where: { id: inscripcionRespuestaSchema.parse(r.cuerpo).parejaId },
        data: { estado: 'CONFIRMADA' },
      });
    }
    const r = await inscribir(codigos.abierto, nuevo('52000000'), nuevo('53000000'));
    expect(r.status).toBe(201);
    const { parejaId, listaDeEspera } = inscripcionRespuestaSchema.parse(r.cuerpo);
    expect(listaDeEspera).toBe(true);
    expect((await prisma.pareja.findUniqueOrThrow({ where: { id: parejaId } })).estado).toBe(
      'ANOTADA',
    );
  });

  it('RF-35 y ADR-06: sin la inscripción abierta no inscribe', async () => {
    for (const codigo of [codigos.cerrado, codigos.vencido, codigos.cancelado]) {
      expect(error(await inscribir(codigo, nuevo('30111222'), nuevo('30111333')))).toEqual([
        409,
        'INSCRIPCION_CERRADA',
      ]);
    }
    for (const codigo of [codigos.borrador, 'no-existe']) {
      expect(error(await inscribir(codigo, nuevo('30111222'), nuevo('30111333')))).toEqual([
        404,
        'NO_ENCONTRADO',
      ]);
    }
    expect(await prisma.jugador.count()).toBe(0);
  });

  it('un DNI nuevo que ya está en el listado responde DNI_EN_LISTADO; uno de otro dueño, no', async () => {
    await enListado(ana.id, '30111222');
    await enListado(beto.id, '30999888');
    const r = await inscribir(codigos.abierto, nuevo('30999888'), nuevo('30111222'));
    expect([...error(r), campos(r)]).toEqual([409, 'DNI_EN_LISTADO', ['jugadores.1.dni']]);
    expect((await inscribir(codigos.abierto, nuevo('30999888'), yaJugue('30111222'))).status).toBe(
      201,
    );
  });

  it('RN-12: usa la categoría del listado del dueño del torneo, no la de otro dueño', async () => {
    await enListado(ana.id, '30111222', 6);
    await enListado(beto.id, '30111222', 8);
    const r = await inscribir(codigos.abierto, yaJugue('30111222'), nuevo('30111333'));
    expect([...error(r), campos(r)]).toEqual([409, 'NO_CUMPLE_REGLAS', ['jugadores.0']]);
  });

  it('RN-08: un jugador no se inscribe dos veces en el mismo torneo', async () => {
    await enListado(ana.id, '30111222');
    expect((await inscribir(codigos.abierto, yaJugue('30111222'), nuevo('30111333'))).status).toBe(
      201,
    );
    const r = await inscribir(codigos.abierto, nuevo('30111444'), yaJugue('30111222'));
    expect([...error(r), campos(r)]).toEqual([409, 'JUGADOR_YA_INSCRIPTO', ['jugadores.1']]);
  });

  it('RN-08 y ADR-11: dos inscripciones a la vez con el mismo jugador: entra una sola', async () => {
    for (let ronda = 0; ronda < 3; ronda++) {
      const dni = `6000000${ronda}`;
      const id = await enListado(ana.id, dni);
      const r = await Promise.all([
        inscribir(codigos.abierto, yaJugue(dni), nuevo(`6100000${ronda}`)),
        inscribir(codigos.abierto, nuevo(`6200000${ronda}`), yaJugue(dni)),
      ]);
      expect(r.map((x) => x.status).sort()).toEqual([201, 409]);
      expect(error(r.find((x) => x.status === 409) as Resultado)[1]).toBe('JUGADOR_YA_INSCRIPTO');
      expect(await prisma.parejaJugador.count({ where: { jugadorId: id } })).toBe(1);
    }
    // El perdedor no deja a su compañero nuevo a medias: la transacción se deshace entera.
    expect(await prisma.pareja.count()).toBe(3);
    expect(await prisma.jugador.count()).toBe(6);
  });

  it('RN-08: sin los controles previos, la restricción de la base también deja entrar una sola', async () => {
    const repo = app.get(InscripcionesRepositorio);
    const [a, b, c] = await Promise.all(
      ['63000000', '63000001', '63000002'].map((dni) => enListado(ana.id, dni)),
    );
    const r = await Promise.allSettled([
      repo.inscribir(abiertoId, ana.id, [{ id: a }, { id: b }]),
      repo.inscribir(abiertoId, ana.id, [{ id: c }, { id: a }]),
    ]);
    expect(r.map((x) => x.status).sort()).toEqual(['fulfilled', 'rejected']);
    const rechazo = r.find((x) => x.status === 'rejected') as PromiseRejectedResult;
    expect((rechazo.reason as { codigo: string }).codigo).toBe('JUGADOR_YA_INSCRIPTO');
    expect(await prisma.pareja.count()).toBe(1);
  });

  it('dos jugadores nuevos con el mismo DNI a la vez: entra uno solo', async () => {
    const r = await Promise.all([
      inscribir(codigos.abierto, nuevo('70000000'), nuevo('71000000')),
      inscribir(codigos.abierto, nuevo('72000000'), nuevo('70000000')),
    ]);
    const estados = r.map((x) => (x.status === 201 ? 'ok' : error(x)[1])).sort();
    expect(estados).toEqual(['DNI_EN_LISTADO', 'ok']);
    expect(await prisma.jugador.count({ where: { dni: '70000000' } })).toBe(1);
    expect(await prisma.pareja.count()).toBe(1);
  });

  it('RN-13: un hombre no se inscribe en un torneo femenino', async () => {
    const r = await inscribir(
      codigos.femenino,
      nuevo('30111222', { sexo: 'FEMENINO' }),
      nuevo('30111333'),
    );
    expect([...error(r), campos(r)]).toEqual([409, 'NO_CUMPLE_REGLAS', ['jugadores.1']]);
    expect(await prisma.jugador.count()).toBe(0);
  });

  it('RN-03: en suma 9 una pareja que suma 8 no se inscribe y una que suma 9, sí', async () => {
    const no = await inscribir(
      codigos.suma,
      nuevo('30111222', { categoria: 4 }),
      nuevo('30111333', { categoria: 4, sexo: 'FEMENINO' }),
    );
    expect([...error(no), campos(no)]).toEqual([409, 'NO_CUMPLE_REGLAS', ['jugadores']]);
    const si = await inscribir(
      codigos.suma,
      nuevo('30111222', { categoria: 6 }),
      nuevo('30111333', { categoria: 3 }),
    );
    expect(si.status).toBe(201);
  });

  it('RF-10 y RF-13: valida la pareja y los campos de cada jugador', async () => {
    const casos: Array<[object[], string[]]> = [
      [[nuevo('30111222')], ['jugadores']],
      [[nuevo('30111222'), nuevo('30111222')], ['jugadores.1.dni']],
      [[nuevo('30111222'), nuevo('123')], ['jugadores.1.dni']],
      [[nuevo('30111222'), nuevo('30111333', { telefono: '' })], ['jugadores.1.telefono']],
      [[nuevo('30111222'), nuevo('30111333', { categoria: 9 })], ['jugadores.1.categoria']],
      [[nuevo('30111222'), nuevo('30111333', { sexo: 'OTRO' })], ['jugadores.1.sexo']],
      [[yaJugue('30111222'), nuevo('30111333')], ['jugadores.0.dni']],
    ];
    for (const [jugadores, esperados] of casos) {
      const r = await inscribir(codigos.abierto, ...jugadores);
      expect([...error(r), campos(r)]).toEqual([400, 'VALIDACION', esperados]);
    }
    expect(await prisma.jugador.count()).toBe(0);
  });

  it('ADR-10: a la inscripción número 11 en una hora responde DEMASIADAS_PETICIONES', async () => {
    for (let i = 0; i < 10; i++) {
      expect((await inscribir('x'.repeat(20), nuevo('30111222'), nuevo('30111333'))).status).toBe(
        404,
      );
    }
    expect(error(await inscribir(codigos.abierto, nuevo('30111222'), nuevo('30111333')))).toEqual([
      429,
      'DEMASIADAS_PETICIONES',
    ]);
    expect(await prisma.jugador.count()).toBe(0);
  });
});

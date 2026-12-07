import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  aIsoArgentina,
  circuitoPublicoSchema,
  circuitoSchema,
  complejoSchema,
  filaRankingSchema,
  respuestaErrorSchema,
  sesionSchema,
  torneoPublicoSchema,
  torneoSchema,
  z,
} from '@padelpro/shared';
import { PrismaClient } from '@prisma/client';
import { AppModule } from '../../src/app.module';
import { configurarApp } from '../../src/common/configurar-app';

// P-12 contra padelpro_test. Datos inventados.
process.env.JWT_ACCESS_SECRET = 'secreto-de-prueba';

const prisma = new PrismaClient();
let app: INestApplication;
let base: string;

interface Resultado {
  status: number;
  cuerpo: unknown;
  cache: string | null;
  texto: string;
}

async function pedir(metodo: string, ruta: string, credencial?: string, cuerpo?: unknown) {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (credencial) headers.authorization = `Bearer ${credencial}`;
  const r = await fetch(`${base}${ruta}`, {
    method: metodo,
    headers,
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
  const texto = await r.text();
  return {
    status: r.status,
    cuerpo: texto ? JSON.parse(texto) : undefined,
    cache: r.headers.get('cache-control'),
    texto,
  } satisfies Resultado;
}

const error = (r: Resultado): [number, string] => [
  r.status,
  respuestaErrorSchema.parse(r.cuerpo).error.code,
];

const DIA = 86_400_000;
const aLas = (d: number, h: number): string =>
  aIsoArgentina(new Date(Math.floor(Date.now() / DIA) * DIA + d * DIA + (h + 3) * 3_600_000));
const anioActual = Number(aIsoArgentina(new Date()).slice(0, 4));
const CACHE = 'public, max-age=0, s-maxage=30';

let token: string;
let duenoId: string;
let circuitoId: string;
let slug: string;
let complejoId: string;
let canchaId: string;
const contacto: string[] = []; // dni y teléfonos que nunca deben salir

let dni = 43_000_000;
async function jugador(apellido: string, nombre = 'Juan'): Promise<string> {
  dni += 1;
  const telefono = `11 4444-${dni % 10000}`;
  contacto.push(String(dni), telefono);
  const j = await prisma.jugador.create({
    data: {
      duenoId,
      dni: String(dni),
      nombre,
      apellido,
      sexo: 'MASCULINO',
      categoria: 7,
      telefono,
    },
  });
  return j.id;
}

let dia = 40;
async function torneo(tipo: 'MASCULINO' | 'FEMENINO', abrir = true): Promise<string> {
  const enDia = dia++;
  const r = await pedir('POST', '/torneos', token, {
    circuitoId,
    complejoId,
    nombre: `Torneo ${enDia}`,
    tipo,
    cupoParejas: 16,
    inscripcionCierraEn: aLas(5, 12),
    jornadas: [{ inicio: aLas(enDia, 9), fin: aLas(enDia, 18) }],
    canchaIds: [canchaId],
  });
  const { id } = torneoSchema.parse(r.cuerpo);
  if (abrir) await pedir('POST', `/torneos/${id}/abrir-inscripcion`, token, {});
  return id;
}

const codigoDe = async (id: string): Promise<string> =>
  (await prisma.torneo.findUniqueOrThrow({ where: { id } })).codigoPublico!;

beforeAll(async () => {
  const modulo = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = modulo.createNestApplication();
  configurarApp(app);
  await app.listen(0);
  base = `${await app.getUrl()}/api/v1`;
  await prisma.$executeRawUnsafe('TRUNCATE usuarios CASCADE');
  await prisma.$executeRawUnsafe('TRUNCATE intentos');
  const s = sesionSchema.parse(
    (
      await pedir('POST', '/auth/registro', undefined, {
        nombre: 'Ana',
        apellido: 'Inventada',
        email: 'ana@ejemplo.test',
        password: 'clave-segura-1',
      })
    ).cuerpo,
  );
  token = s.accessToken;
  duenoId = s.usuario.id;
  const c = circuitoSchema.parse(
    (
      await pedir('POST', '/circuitos', token, {
        nombre: 'Liga',
        tipoCategoria: 'PURA',
        valorCategoria: 7,
      })
    ).cuerpo,
  );
  circuitoId = c.id;
  slug = c.slug;
  complejoId = complejoSchema.parse(
    (await pedir('POST', '/complejos', token, { nombre: 'Club', direccion: 'Calle 123' })).cuerpo,
  ).id;
  canchaId = (
    (await pedir('POST', `/complejos/${complejoId}/canchas`, token, { nombre: 'Cancha 1' }))
      .cuerpo as { id: string }
  ).id;
});

afterAll(async () => {
  await prisma.$executeRawUnsafe('TRUNCATE usuarios CASCADE');
  await prisma.$executeRawUnsafe('TRUNCATE intentos');
  await prisma.$disconnect();
  await app.close();
});

describe('GET /publico/circuitos/{slug}', () => {
  it('404 si no existe, y 400 en el ranking si falta el tipo', async () => {
    const r = await pedir('GET', '/publico/circuitos/no-existe');
    expect(error(r)).toEqual([404, 'NO_ENCONTRADO']);
    expect(
      error(await pedir('GET', '/publico/circuitos/no-existe/ranking?tipo=MASCULINO')),
    ).toEqual([404, 'NO_ENCONTRADO']);
    expect(error(await pedir('GET', `/publico/circuitos/${slug}/ranking`))).toEqual([
      400,
      'VALIDACION',
    ]);
    expect(
      error(await pedir('GET', `/publico/circuitos/${slug}/ranking?tipo=MASCULINO&anio=abc`)),
    ).toEqual([400, 'VALIDACION']);
  });

  it('lista los torneos sin los borradores, con su código, y los años con ranking', async () => {
    const borrador = await torneo('MASCULINO', false);
    const abierto = await torneo('MASCULINO');
    const puntuado = await torneo('FEMENINO');
    const j = await jugador('Alfa');
    await prisma.puntaje.createMany({
      data: [
        { torneoId: puntuado, jugadorId: j, anio: anioActual + 1, instancia: 'ZONA', puntos: 100 },
        { torneoId: abierto, jugadorId: j, anio: anioActual + 2, instancia: 'ZONA', puntos: 100 },
      ],
    });

    const r = await pedir('GET', `/publico/circuitos/${slug}`);
    expect(r.status).toBe(200);
    expect(r.cache).toBe(CACHE);
    const c = circuitoPublicoSchema.parse(r.cuerpo);
    expect(c).toMatchObject({ nombre: 'Liga', tipoCategoria: 'PURA', valorCategoria: 7 });
    expect(c.aniosRanking).toEqual([anioActual + 2, anioActual + 1]);
    expect(c.torneos.map((t) => t.codigo)).toEqual([
      await codigoDe(puntuado),
      await codigoDe(abierto),
    ]);
    expect(c.torneos.map((t) => t.estado)).toEqual(['INSCRIPCION_ABIERTA', 'INSCRIPCION_ABIERTA']);
    // El borrador todavía no tiene código; no aparece por su nombre.
    expect(c.torneos.map((t) => t.nombre)).not.toContain(
      (await prisma.torneo.findUniqueOrThrow({ where: { id: borrador } })).nombre,
    );
    contacto.forEach((x) => expect(r.texto).not.toContain(x));
  });

  it('sigue visible aunque el dueño esté suspendido (CU-17)', async () => {
    await prisma.usuario.update({ where: { id: duenoId }, data: { suspendidoEn: new Date() } });
    const r = await pedir('GET', `/publico/circuitos/${slug}`);
    await prisma.usuario.update({ where: { id: duenoId }, data: { suspendidoEn: null } });
    expect(r.status).toBe(200);
  });
});

describe('GET /publico/circuitos/{slug}/ranking', () => {
  it('empates con el mismo puesto, filtro por tipo y por año, sin datos de contacto', async () => {
    const t = await torneo('MASCULINO');
    const femenino = await torneo('FEMENINO');
    const proximo = await torneo('MASCULINO');
    const campeon = await jugador('Campeón', 'Carlos');
    const zeta = await jugador('Zeta', 'Ana');
    const alfa = await jugador('Alfa', 'Beto');
    const ultimo = await jugador('Ultimo');
    const solo2027 = await jugador('Futuro');
    await prisma.puntaje.createMany({
      data: [
        { torneoId: t, jugadorId: campeon, anio: anioActual, instancia: 'CAMPEON', puntos: 1000 },
        { torneoId: t, jugadorId: zeta, anio: anioActual, instancia: 'FINALISTA', puntos: 600 },
        { torneoId: t, jugadorId: alfa, anio: anioActual, instancia: 'FINALISTA', puntos: 600 },
        { torneoId: t, jugadorId: ultimo, anio: anioActual, instancia: 'ZONA', puntos: 100 },
        {
          torneoId: femenino,
          jugadorId: ultimo,
          anio: anioActual,
          instancia: 'CAMPEON',
          puntos: 1000,
        },
        {
          torneoId: proximo,
          jugadorId: solo2027,
          anio: anioActual + 1,
          instancia: 'ZONA',
          puntos: 100,
        },
      ],
    });
    const ranking = async (consulta: string) => {
      const r = await pedir('GET', `/publico/circuitos/${slug}/ranking?${consulta}`);
      expect(r.status).toBe(200);
      expect(r.cache).toBe(CACHE);
      contacto.forEach((x) => expect(r.texto).not.toContain(x));
      return z.array(filaRankingSchema).parse(r.cuerpo);
    };

    // Sin anio vale el año en curso; los empatados comparten puesto y se ordenan por apellido.
    const masculino = await ranking('tipo=MASCULINO');
    expect(masculino.map((f) => [f.puesto, f.apellido, f.puntos, f.titulos, f.finales])).toEqual([
      [1, 'Campeón', 1000, 1, 1],
      [2, 'Alfa', 600, 0, 1],
      [2, 'Zeta', 600, 0, 1],
      [4, 'Ultimo', 100, 0, 0],
    ]);
    expect(masculino[1].nombre).toBe('Beto');
    expect(Object.keys(masculino[0]).sort()).toEqual([
      'apellido',
      'finales',
      'nombre',
      'puesto',
      'puntos',
      'titulos',
    ]);

    // RN-14: cada tipo tiene su ranking.
    expect((await ranking('tipo=FEMENINO')).map((f) => f.apellido)).toEqual(['Ultimo']);
    expect(await ranking('tipo=MIXTO')).toEqual([]);

    // Año pedido: el actual da lo mismo que el default; el siguiente, solo sus puntos.
    expect(await ranking(`tipo=MASCULINO&anio=${anioActual}`)).toEqual(masculino);
    expect((await ranking(`tipo=MASCULINO&anio=${anioActual + 1}`)).map((f) => f.apellido)).toEqual(
      ['Futuro'],
    );
    expect(await ranking(`tipo=MASCULINO&anio=${anioActual + 5}`)).toEqual([]);
  });
});

describe('GET /publico/torneos/{codigo}', () => {
  it('sin fixture hasta que el torneo está en juego, y con él después; sin DNI ni teléfono', async () => {
    const id = await torneo('MASCULINO');
    const codigo = await codigoDe(id);
    const antes = await pedir('GET', `/publico/torneos/${codigo}`);
    expect(antes.cache).toBe(CACHE);
    expect(torneoPublicoSchema.parse(antes.cuerpo).fixture).toBeNull();

    for (let i = 0; i < 4; i++) {
      const jugadores = [await jugador(`Pareja${i}A`), await jugador(`Pareja${i}B`)];
      await prisma.pareja.create({
        data: {
          torneoId: id,
          origen: 'LINK',
          estado: 'CONFIRMADA',
          jugadores: { create: jugadores.map((jugadorId, k) => ({ jugadorId, posicion: k + 1 })) },
        },
      });
    }
    await pedir('POST', `/torneos/${id}/cerrar-inscripcion`, token);
    expect((await pedir('POST', `/torneos/${id}/fixture`, token)).status).toBe(201);
    const armado = await pedir('GET', `/publico/torneos/${codigo}`);
    expect(torneoPublicoSchema.parse(armado.cuerpo).fixture).toBeNull();

    expect((await pedir('POST', `/torneos/${id}/iniciar`, token)).status).toBe(200);
    const r = await pedir('GET', `/publico/torneos/${codigo}`);
    expect(r.status).toBe(200);
    expect(r.cache).toBe(CACHE);
    const { fixture, estado } = torneoPublicoSchema.parse(r.cuerpo);
    expect(estado).toBe('EN_JUEGO');
    expect(fixture!.partidos.length).toBeGreaterThan(0);
    expect(fixture).toMatchObject({
      avisos: [],
      desactualizado: false,
      torneosAfectados: [],
      canchas: [],
    });
    contacto.forEach((x) => expect(r.texto).not.toContain(x));
  });

  it('un borrador o un código inventado dan 404', async () => {
    const borrador = await codigoDe(await torneo('MASCULINO', false));
    expect(error(await pedir('GET', `/publico/torneos/${borrador}`))).toEqual([
      404,
      'NO_ENCONTRADO',
    ]);
    expect(error(await pedir('GET', '/publico/torneos/inventado'))).toEqual([404, 'NO_ENCONTRADO']);
  });

  it('un código o un slug con formato imposible dan 404 sin consultar la base (EC-22)', async () => {
    for (const ruta of [
      '/publico/torneos/abc',
      `/publico/torneos/${'a'.repeat(21)}`,
      '/publico/circuitos/Mal%20Slug',
      `/publico/circuitos/${'a'.repeat(121)}`,
      `/publico/circuitos/${'a'.repeat(121)}/ranking?tipo=MASCULINO`,
    ]) {
      expect(error(await pedir('GET', ruta))).toEqual([404, 'NO_ENCONTRADO']);
    }
    expect(
      error(
        await pedir('POST', '/publico/torneos/abc/buscar-jugador', undefined, { dni: '30111222' }),
      ),
    ).toEqual([404, 'NO_ENCONTRADO']);
  });

  it('toda respuesta lleva cabeceras de seguridad y la privada no se guarda', async () => {
    const pub = await fetch(`${base}/publico/circuitos/${slug}`);
    const privada = await fetch(`${base}/circuitos`, {
      headers: { authorization: `Bearer ${token}` },
    });
    for (const r of [pub, privada]) {
      expect(r.headers.get('x-content-type-options')).toBe('nosniff');
      expect(r.headers.get('content-security-policy')).toBe(
        "default-src 'none'; frame-ancestors 'none'",
      );
      expect(r.headers.get('x-frame-options')).toBe('DENY');
      expect(r.headers.get('referrer-policy')).toBe('no-referrer');
      expect(r.headers.get('x-powered-by')).toBeNull();
    }
    expect(pub.headers.get('cache-control')).toBe(CACHE);
    expect(privada.headers.get('cache-control')).toBe('private, no-store');
  });
});

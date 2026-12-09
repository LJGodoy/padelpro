import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { hash } from '@node-rs/argon2';
import {
  circuitoSchema,
  cuentaDuenoSchema,
  fixtureSchema,
  paginaDe,
  rankingSchema,
  respuestaErrorSchema,
  sesionSchema,
  torneoPublicoSchema,
  torneoSchema,
  z,
} from '@padelpro/shared';
import { PrismaClient } from '@prisma/client';
import { AppModule } from '../../src/app.module';
import { configurarApp } from '../../src/common/configurar-app';
import { incumplimiento } from '../../src/reglas/elegibilidad';

// P-14, cuenta de demostración, contra padelpro_test. Datos inventados.
process.env.JWT_ACCESS_SECRET = 'secreto-de-prueba';

const prisma = new PrismaClient();
let app: INestApplication;
let base: string;

interface Resultado {
  status: number;
  cuerpo: unknown;
  cookie?: string;
  cache: string | null;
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
    cookie: /^refresh_token=([^;]*)/.exec(r.headers.getSetCookie()[0] ?? '')?.[1],
    cache: r.headers.get('cache-control'),
  } satisfies Resultado;
}

const PASSWORD = 'clave-segura-1';

beforeAll(async () => {
  const modulo = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = modulo.createNestApplication();
  configurarApp(app);
  await app.listen(0);
  base = `${await app.getUrl()}/api/v1`;
  await prisma.$executeRawUnsafe('TRUNCATE usuarios CASCADE');
  await prisma.$executeRawUnsafe('TRUNCATE intentos');
});

afterAll(async () => {
  await prisma.$executeRawUnsafe('TRUNCATE usuarios CASCADE');
  await prisma.$executeRawUnsafe('TRUNCATE intentos');
  await prisma.$disconnect();
  await app.close();
});

let token: string;
let usuarioId: string;

describe('POST /demo', () => {
  it('crea una cuenta de dueño con datos y la sesión abierta', async () => {
    const r = await pedir('POST', '/demo');
    expect(r.status).toBe(201);
    expect(r.cookie).toBeTruthy();
    expect(r.cache).toBe('private, no-store');
    const s = sesionSchema.parse(r.cuerpo);
    expect(s.usuario.rol).toBe('DUENO');
    const hasta = Date.parse(s.usuario.demoHasta!) - Date.now();
    expect(hasta).toBeGreaterThan(23 * 3_600_000);
    expect(hasta).toBeLessThanOrEqual(24 * 3_600_000);
    token = s.accessToken;
    usuarioId = s.usuario.id;

    // La cookie renueva la sesión y sigue diciendo que es una demo.
    const renovada = await fetch(`${base}/auth/refresh`, {
      method: 'POST',
      headers: { cookie: `refresh_token=${r.cookie}` },
    });
    expect(sesionSchema.parse(await renovada.json()).usuario.demoHasta).toBe(s.usuario.demoHasta);
  });

  it('el dueño ve sus 3 circuitos y 9 torneos, con el fixture del finalizado completo', async () => {
    const circuitos = z
      .array(circuitoSchema)
      .parse((await pedir('GET', '/circuitos', token)).cuerpo);
    expect(circuitos).toHaveLength(3);
    const torneos = z.array(torneoSchema).parse((await pedir('GET', '/torneos', token)).cuerpo);
    expect(torneos).toHaveLength(9);
    const estados = torneos.map((t) => t.estado);
    for (const e of ['FINALIZADO', 'EN_JUEGO', 'INSCRIPCION_ABIERTA']) {
      expect(estados.filter((x) => x === e)).toHaveLength(3);
    }

    // Cada circuito tiene un tipo y sus 3 torneos lo heredan.
    for (const c of circuitos) {
      expect(torneos.filter((t) => t.circuitoId === c.id).map((t) => t.tipo)).toEqual(
        Array(3).fill(c.tipo),
      );
    }
    expect(await prisma.cambioCategoria.count({ where: { cambiadaPor: usuarioId } })).toBe(3);

    const finalizado = torneos.find((t) => t.estado === 'FINALIZADO')!;
    const f = fixtureSchema.parse(
      (await pedir('GET', `/torneos/${finalizado.id}/fixture`, token)).cuerpo,
    );
    expect(f.partidos).toHaveLength(23);
    expect(f.partidos.every((p) => p.resultado && p.pareja1 && p.pareja2)).toBe(true);
    expect(f.desactualizado).toBe(false);
    expect(f.avisos.map((a) => a.codigo)).not.toContain('TURNOS_INSUFICIENTES');

    // Ranking público con puntos del finalizado.
    const circuito = circuitos.find((c) => c.id === finalizado.circuitoId)!;
    const anio = Number(finalizado.jornadas[1].inicio.slice(0, 4));
    const ranking = await pedir('GET', `/publico/circuitos/${circuito.slug}/ranking?anio=${anio}`);
    expect(ranking.status).toBe(200);
    const { filas } = rankingSchema.parse(ranking.cuerpo);
    expect(filas[0].puntos).toBeGreaterThanOrEqual(1000);
  });

  it('en juego se pueden cargar resultados', async () => {
    const torneos = z.array(torneoSchema).parse((await pedir('GET', '/torneos', token)).cuerpo);
    const enJuego = torneos.find((t) => t.estado === 'EN_JUEGO')!;
    const f = fixtureSchema.parse(
      (await pedir('GET', `/torneos/${enJuego.id}/fixture`, token)).cuerpo,
    );
    const pendiente = f.partidos.find((p) => !p.resultado && p.pareja1 && p.pareja2)!;
    const r = await pedir('PUT', `/partidos/${pendiente.id}/resultado`, token, {
      tipo: 'NORMAL',
      sets: [
        { games1: 6, games2: 3 },
        { games1: 6, games2: 4 },
      ],
    });
    expect(r.status).toBe(200);
  });

  it('el torneo abierto acepta inscripciones por su link con jugadores del listado', async () => {
    const torneo = await prisma.torneo.findFirstOrThrow({
      where: { estado: 'INSCRIPCION_ABIERTA', circuito: { duenoId: usuarioId } },
      include: { circuito: true, parejas: { include: { jugadores: true } } },
    });
    const pagina = await pedir('GET', `/publico/torneos/${torneo.codigoPublico}`);
    expect(pagina.status).toBe(200);
    torneoPublicoSchema.parse(pagina.cuerpo);

    const anotados = new Set(torneo.parejas.flatMap((p) => p.jugadores.map((j) => j.jugadorId)));
    const libres = (await prisma.jugador.findMany({ where: { duenoId: usuarioId } })).filter(
      (j) => !anotados.has(j.id),
    );
    const [a, b] = libres.flatMap((x) =>
      libres
        .filter((y) => y.id > x.id && !incumplimiento(torneo.circuito, torneo.tipo, [x, y]))
        .map((y) => [x, y]),
    )[0];
    const r = await pedir('POST', `/publico/torneos/${torneo.codigoPublico}/parejas`, undefined, {
      jugadores: [
        { tipo: 'YA_JUGUE', dni: a.dni },
        { tipo: 'YA_JUGUE', dni: b.dni },
      ],
    });
    expect(r.status).toBe(201);
  });

  it('borra las demos vencidas con sus datos y no toca las cuentas reales', async () => {
    const real = await prisma.usuario.create({
      data: {
        nombre: 'Ana',
        apellido: 'Inventada',
        email: 'ana@ejemplo.test',
        passwordHash: await hash(PASSWORD),
      },
    });
    await prisma.usuario.update({
      where: { id: usuarioId },
      data: { demoHasta: new Date(Date.now() - 1000) },
    });
    expect((await pedir('POST', '/demo')).status).toBe(201);
    expect(await prisma.usuario.findUnique({ where: { id: usuarioId } })).toBeNull();
    expect(await prisma.usuario.findUnique({ where: { id: real.id } })).not.toBeNull();
    expect(await prisma.jugador.count({ where: { duenoId: usuarioId } })).toBe(0);
    // Solo quedan los datos de la demo nueva.
    expect(await prisma.torneo.count()).toBe(9);
    expect(await prisma.complejo.count()).toBe(2);
  });

  it('el administrador no ve las demos en la lista de dueños', async () => {
    await prisma.usuario.create({
      data: {
        rol: 'ADMIN',
        nombre: 'Administrador',
        apellido: 'General',
        email: 'admin@ejemplo.test',
        passwordHash: await hash(PASSWORD),
      },
    });
    const admin = sesionSchema.parse(
      (
        await pedir('POST', '/auth/login', undefined, {
          email: 'admin@ejemplo.test',
          password: PASSWORD,
        })
      ).cuerpo,
    ).accessToken;
    const lista = paginaDe(cuentaDuenoSchema).parse(
      (await pedir('GET', '/admin/duenos', admin)).cuerpo,
    );
    expect(lista.data.map((c) => c.email)).toEqual(['ana@ejemplo.test']);
  });

  it('limita a 5 demos por hora por visitante', async () => {
    // Ya van 2 en esta prueba.
    for (let i = 0; i < 3; i++) expect((await pedir('POST', '/demo')).status).toBe(201);
    const r = await pedir('POST', '/demo');
    expect([r.status, respuestaErrorSchema.parse(r.cuerpo).error.code]).toEqual([
      429,
      'DEMASIADAS_PETICIONES',
    ]);
  });
});

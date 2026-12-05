import { PrismaClient } from '@prisma/client';
import { LimiteIntentos } from '../../src/common/limite-intentos';
import type { PrismaService } from '../../src/common/prisma.service';

// Contra padelpro_test. IP inventadas (rango de documentación 192.0.2.0/24).
const prisma = new PrismaClient();
const limiteados = new LimiteIntentos(prisma as PrismaService, 'secreto-de-prueba');
const limite = { maximo: 3, ventanaMs: 15 * 60_000 };
const inicio = new Date('2026-12-04T12:00:00Z');
const minutos = (n: number): Date => new Date(inicio.getTime() + n * 60_000);

async function resultado(promesa: Promise<void>): Promise<string> {
  try {
    await promesa;
    return 'ok';
  } catch (error) {
    return (error as { codigo?: string }).codigo ?? 'otro';
  }
}

describe('ADR-10: límite de intentos', () => {
  beforeEach(() => prisma.$executeRawUnsafe('TRUNCATE intentos'));
  afterAll(() => prisma.$disconnect());

  it('deja pasar hasta el máximo y rechaza el siguiente con DEMASIADAS_PETICIONES', async () => {
    const r: string[] = [];
    for (let i = 0; i < 4; i++) {
      r.push(await resultado(limiteados.registrar('buscar-dni', '192.0.2.1', limite, inicio)));
    }
    expect(r).toEqual(['ok', 'ok', 'ok', 'DEMASIADAS_PETICIONES']);
  });

  it('cuenta aparte por visitante y por operación', async () => {
    for (let i = 0; i < 3; i++)
      await limiteados.registrar('buscar-dni', '192.0.2.1', limite, inicio);
    await expect(
      limiteados.registrar('buscar-dni', '192.0.2.2', limite, inicio),
    ).resolves.toBeUndefined();
    await expect(
      limiteados.registrar('inscribir', '192.0.2.1', limite, inicio),
    ).resolves.toBeUndefined();
  });

  it('en una ventana nueva el visitante vuelve a empezar', async () => {
    for (let i = 0; i < 4; i++) {
      await resultado(limiteados.registrar('buscar-dni', '192.0.2.1', limite, inicio));
    }
    await expect(
      limiteados.registrar('buscar-dni', '192.0.2.1', limite, minutos(15)),
    ).resolves.toBeUndefined();
  });

  it('con 20 pedidos a la vez deja pasar exactamente el máximo', async () => {
    const r = await Promise.all(
      Array.from({ length: 20 }, () =>
        resultado(limiteados.registrar('buscar-dni', '192.0.2.1', limite, inicio)),
      ),
    );
    expect(r.filter((x) => x === 'ok')).toHaveLength(3);
    expect(r.filter((x) => x === 'DEMASIADAS_PETICIONES')).toHaveLength(17);
  });

  it('no guarda la IP en claro', async () => {
    await limiteados.registrar('buscar-dni', '192.0.2.1', limite, inicio);
    const filas = await prisma.intento.findMany();
    expect(filas).toHaveLength(1);
    expect(filas[0].clave).toMatch(/^buscar-dni:[0-9a-f]{64}$/);
    expect(filas[0].clave).not.toContain('192.0.2.1');
  });

  it('la huella depende del secreto', async () => {
    await limiteados.registrar('op', '192.0.2.1', limite, inicio);
    await new LimiteIntentos(prisma as PrismaService, 'otro-secreto').registrar(
      'op',
      '192.0.2.1',
      limite,
      inicio,
    );
    expect(await prisma.intento.count()).toBe(2);
  });

  it('exige un secreto', () => {
    expect(() => new LimiteIntentos(prisma as PrismaService, '')).toThrow();
  });
});

import { EstadoPareja, EstadoTorneo, Instancia, PrismaClient, Sexo } from '@prisma/client';

// Prueba que la base creada por la migracion impide lo que enumera la seccion 5 del modelo de datos.
// Usa DATABASE_URL (apunta a padelpro_test). Todos los datos son inventados.
const prisma = new PrismaClient();

interface FilaRanking {
  jugador_id: string;
  puntos: number;
  titulos: number;
  finales: number;
  puesto: number;
}

interface Base {
  duenoId: string;
  circuitoId: string;
  complejoId: string;
  torneoId: string;
}

async function limpiar(): Promise<void> {
  // Todo cuelga de usuarios; intentos no se usa aca.
  await prisma.$executeRawUnsafe('TRUNCATE usuarios CASCADE');
}

// Falla si la promesa se resuelve; si se rechaza, el mensaje debe nombrar la restriccion.
async function rechaza(promesa: Promise<unknown>, restriccion: RegExp): Promise<void> {
  let mensaje: string | undefined;
  try {
    await promesa;
  } catch (error) {
    mensaje = error instanceof Error ? error.message : String(error);
  }
  expect(mensaje).toBeDefined();
  expect(mensaje).toMatch(restriccion);
}

let contador = 0;
const siguiente = (): number => ++contador;

async function crearBase(tipo: 'MIXTO' | 'MASCULINO' = 'MIXTO'): Promise<Base> {
  const n = siguiente();
  const dueno = await prisma.usuario.create({
    data: {
      nombre: 'Dueno',
      apellido: `Prueba${n}`,
      email: `dueno${n}@ejemplo.test`,
      passwordHash: 'hash-inventado',
    },
  });
  const circuito = await prisma.circuito.create({
    data: {
      duenoId: dueno.id,
      nombre: `Circuito ${n}`,
      slug: `circuito-${n}`,
      tipo,
      tipoCategoria: 'PURA',
      valorCategoria: 5,
    },
  });
  const complejo = await prisma.complejo.create({
    data: { duenoId: dueno.id, nombre: `Complejo ${n}`, direccion: 'Calle Falsa 123' },
  });
  const torneo = await crearTorneo(circuito.id, complejo.id, { tipo });
  return {
    duenoId: dueno.id,
    circuitoId: circuito.id,
    complejoId: complejo.id,
    torneoId: torneo.id,
  };
}

async function crearTorneo(
  circuitoId: string,
  complejoId: string,
  extra: { tipo?: 'MIXTO' | 'MASCULINO'; estado?: EstadoTorneo; cupoParejas?: number } = {},
): Promise<{ id: string }> {
  const n = siguiente();
  const finalizado = extra.estado === 'FINALIZADO';
  // Sin tipo, el del circuito: la clave foránea (circuito_id, tipo) no deja otro.
  const { tipo } = await prisma.circuito.findUniqueOrThrow({ where: { id: circuitoId } });
  return prisma.torneo.create({
    data: {
      circuitoId,
      complejoId,
      nombre: `Torneo ${n}`,
      tipo: extra.tipo ?? tipo,
      estado: extra.estado ?? 'BORRADOR',
      cupoParejas: extra.cupoParejas ?? 16,
      inscripcionCierraEn: new Date('2026-03-01T12:00:00Z'),
      codigoPublico: extra.estado === 'BORRADOR' || !extra.estado ? null : `cod${n}`,
      finalizadoEn: finalizado ? new Date('2026-03-10T12:00:00Z') : null,
    },
    select: { id: true },
  });
}

async function crearJugador(
  duenoId: string,
  dni: string = String(20000000 + siguiente()),
  categoria = 4,
): Promise<string> {
  const n = siguiente();
  const jugador = await prisma.jugador.create({
    data: {
      duenoId,
      dni,
      nombre: `Jugador${n}`,
      apellido: 'Inventado',
      sexo: n % 2 === 0 ? Sexo.FEMENINO : Sexo.MASCULINO,
      categoria,
      telefono: '1100000000',
    },
  });
  return jugador.id;
}

async function crearPareja(
  torneoId: string,
  jugadores: string[],
  estado: EstadoPareja = 'CONFIRMADA',
): Promise<string> {
  const pareja = await prisma.pareja.create({
    data: { torneoId, origen: 'MANUAL', estado, activa: estado !== 'ANULADA' },
  });
  for (const [i, jugadorId] of jugadores.entries()) {
    await prisma.parejaJugador.create({
      data: {
        parejaId: pareja.id,
        jugadorId,
        torneoId,
        activa: pareja.activa,
        posicion: i + 1,
      },
    });
  }
  return pareja.id;
}

describe('Restricciones de la base de datos (modelo de datos, seccion 5)', () => {
  beforeEach(limpiar);
  afterEach(limpiar);
  afterAll(() => prisma.$disconnect());

  describe('mismo DNI en el listado de un dueno', () => {
    it('RN-12: rechaza dos jugadores con el mismo DNI del mismo dueno', async () => {
      const { duenoId } = await crearBase();
      await crearJugador(duenoId, '30111222');
      await rechaza(crearJugador(duenoId, '30111222'), /jugadores_dueno_id_dni_key|dueno_id/);
    });

    it('RN-12: acepta el mismo DNI en el listado de otro dueno', async () => {
      const a = await crearBase();
      const b = await crearBase();
      await crearJugador(a.duenoId, '30111222');
      await expect(crearJugador(b.duenoId, '30111222')).resolves.toEqual(expect.any(String));
    });

    it('RN-12: rechaza un DNI que no son entre 6 y 9 digitos', async () => {
      const { duenoId } = await crearBase();
      await rechaza(crearJugador(duenoId, '12345'), /jugadores_dni_check/);
      await rechaza(crearJugador(duenoId, '1234567890'), /too long/);
      await rechaza(crearJugador(duenoId, '1234A678'), /jugadores_dni_check/);
      await expect(crearJugador(duenoId, '123456')).resolves.toEqual(expect.any(String));
    });
  });

  describe('un jugador en dos parejas activas del mismo torneo', () => {
    it('RN-08: rechaza al jugador en dos parejas activas del mismo torneo', async () => {
      const { duenoId, torneoId } = await crearBase();
      const j1 = await crearJugador(duenoId);
      const j2 = await crearJugador(duenoId);
      const j3 = await crearJugador(duenoId);
      await crearPareja(torneoId, [j1, j2], 'ANOTADA');
      await rechaza(
        crearPareja(torneoId, [j1, j3], 'CONFIRMADA'),
        /ux_jugador_por_torneo|torneo_id/,
      );
    });

    it('RN-08: acepta al jugador en otro torneo', async () => {
      const base = await crearBase();
      const otro = await crearTorneo(base.circuitoId, base.complejoId);
      const j1 = await crearJugador(base.duenoId);
      const j2 = await crearJugador(base.duenoId);
      await crearPareja(base.torneoId, [j1, j2]);
      await expect(crearPareja(otro.id, [j1, j2])).resolves.toEqual(expect.any(String));
    });

    it('RN-08: acepta al jugador de nuevo cuando su pareja fue anulada', async () => {
      const { duenoId, torneoId } = await crearBase();
      const j1 = await crearJugador(duenoId);
      const j2 = await crearJugador(duenoId);
      const j3 = await crearJugador(duenoId);
      const vieja = await crearPareja(torneoId, [j1, j2]);
      await prisma.pareja.update({
        where: { id: vieja },
        data: { estado: 'ANULADA', activa: false },
      });
      // La base actualiza sola la marca activa de los jugadores (ON UPDATE CASCADE).
      const filas = await prisma.parejaJugador.findMany({ where: { parejaId: vieja } });
      expect(filas.map((f) => f.activa)).toEqual([false, false]);
      await expect(crearPareja(torneoId, [j1, j3])).resolves.toEqual(expect.any(String));
    });

    it('Pareja: rechaza una pareja cuya marca activa no coincide con su estado', async () => {
      const { torneoId } = await crearBase();
      await rechaza(
        prisma.pareja.create({
          data: { torneoId, origen: 'LINK', estado: 'ANULADA', activa: true },
        }),
        /parejas_check/,
      );
      await rechaza(
        prisma.pareja.create({
          data: { torneoId, origen: 'LINK', estado: 'CONFIRMADA', activa: false },
        }),
        /parejas_check/,
      );
    });

    it('Pareja: rechaza un jugador cuya marca activa no coincide con la de su pareja', async () => {
      const { duenoId, torneoId } = await crearBase();
      const j1 = await crearJugador(duenoId);
      const pareja = await prisma.pareja.create({
        data: { torneoId, origen: 'MANUAL', estado: 'CONFIRMADA' },
      });
      await rechaza(
        prisma.parejaJugador.create({
          data: { parejaId: pareja.id, jugadorId: j1, torneoId, activa: false, posicion: 1 },
        }),
        /pareja_jugadores_pareja_id_torneo_id_activa_fkey|Foreign key/i,
      );
    });
  });

  describe('cupos y categorias fuera de rango', () => {
    it('rechaza cupos fuera de 3 a 64 parejas y acepta los limites', async () => {
      const { circuitoId, complejoId } = await crearBase();
      await rechaza(crearTorneo(circuitoId, complejoId, { cupoParejas: 2 }), /cupo_parejas_check/);
      await rechaza(crearTorneo(circuitoId, complejoId, { cupoParejas: 65 }), /cupo_parejas_check/);
      await expect(crearTorneo(circuitoId, complejoId, { cupoParejas: 3 })).resolves.toBeDefined();
      await expect(crearTorneo(circuitoId, complejoId, { cupoParejas: 64 })).resolves.toBeDefined();
    });

    it('la categoria de un circuito puro va de 1 a 8 y la de suma de 2 a 16', async () => {
      const { duenoId } = await crearBase();
      const crear = (tipoCategoria: 'PURA' | 'SUMA', valorCategoria: number): Promise<unknown> =>
        prisma.circuito.create({
          data: {
            duenoId,
            nombre: 'Circuito',
            slug: `slug-${siguiente()}`,
            tipo: 'MIXTO',
            tipoCategoria,
            valorCategoria,
          },
        });
      await rechaza(crear('PURA', 0), /circuitos_check/);
      await rechaza(crear('PURA', 9), /circuitos_check/);
      await rechaza(crear('SUMA', 1), /circuitos_check/);
      await rechaza(crear('SUMA', 17), /circuitos_check/);
      await expect(crear('PURA', 1)).resolves.toBeDefined();
      await expect(crear('PURA', 8)).resolves.toBeDefined();
      await expect(crear('SUMA', 2)).resolves.toBeDefined();
      await expect(crear('SUMA', 16)).resolves.toBeDefined();
    });

    it('la categoria de un jugador va de 1 a 8', async () => {
      const { duenoId } = await crearBase();
      await rechaza(crearJugador(duenoId, undefined, 0), /jugadores_categoria_check/);
      await rechaza(crearJugador(duenoId, undefined, 9), /jugadores_categoria_check/);
      await expect(crearJugador(duenoId, undefined, 1)).resolves.toBeDefined();
      await expect(crearJugador(duenoId, undefined, 8)).resolves.toBeDefined();
    });

    it('un cambio de categoria queda dentro de 1 a 8 y cambia el valor', async () => {
      const { duenoId } = await crearBase();
      const jugadorId = await crearJugador(duenoId);
      const crear = (anterior: number, nueva: number): Promise<unknown> =>
        prisma.cambioCategoria.create({
          data: {
            jugadorId,
            categoriaAnterior: anterior,
            categoriaNueva: nueva,
            cambiadaPor: duenoId,
          },
        });
      await rechaza(crear(0, 3), /categoria_anterior_check/);
      await rechaza(crear(3, 9), /categoria_nueva_check/);
      await rechaza(crear(4, 4), /cambios_categoria_check/);
      await expect(crear(4, 3)).resolves.toBeDefined();
    });
  });

  describe('parejas de otro torneo en un partido o una zona', () => {
    interface Escenario {
      torneoA: string;
      torneoB: string;
      parejaA1: string;
      parejaA2: string;
      parejaB: string;
      zonaA: string;
      zonaB: string;
    }

    async function escenario(): Promise<Escenario> {
      const base = await crearBase();
      const torneoB = (await crearTorneo(base.circuitoId, base.complejoId)).id;
      const jugadores = await Promise.all([1, 2, 3, 4, 5, 6].map(() => crearJugador(base.duenoId)));
      const [parejaA1, parejaA2, parejaB] = [
        await crearPareja(base.torneoId, [jugadores[0], jugadores[1]]),
        await crearPareja(base.torneoId, [jugadores[2], jugadores[3]]),
        await crearPareja(torneoB, [jugadores[4], jugadores[5]]),
      ];
      const zonaA = await prisma.zona.create({ data: { torneoId: base.torneoId, letra: 'A' } });
      const zonaB = await prisma.zona.create({ data: { torneoId: torneoB, letra: 'A' } });
      return {
        torneoA: base.torneoId,
        torneoB,
        parejaA1,
        parejaA2,
        parejaB,
        zonaA: zonaA.id,
        zonaB: zonaB.id,
      };
    }

    it('rechaza un partido con una pareja de otro torneo', async () => {
      const e = await escenario();
      await rechaza(
        prisma.partido.create({
          data: {
            torneoId: e.torneoA,
            numero: 1,
            ronda: 'FINAL',
            pareja1Id: e.parejaA1,
            pareja2Id: e.parejaB,
          },
        }),
        /partidos_pareja2_id_torneo_id_fkey|Foreign key/i,
      );
      await rechaza(
        prisma.partido.create({
          data: {
            torneoId: e.torneoA,
            numero: 1,
            ronda: 'FINAL',
            pareja1Id: e.parejaB,
            pareja2Id: e.parejaA2,
          },
        }),
        /partidos_pareja1_id_torneo_id_fkey|Foreign key/i,
      );
    });

    it('rechaza un partido de una zona de otro torneo', async () => {
      const e = await escenario();
      await rechaza(
        prisma.partido.create({ data: { torneoId: e.torneoA, numero: 1, zonaId: e.zonaB } }),
        /partidos_zona_id_torneo_id_fkey|Foreign key/i,
      );
    });

    it('rechaza una pareja puesta en una zona de otro torneo', async () => {
      const e = await escenario();
      await rechaza(
        prisma.pareja.update({
          where: { id: e.parejaA1 },
          data: { zonaId: e.zonaB, ordenEnZona: 1 },
        }),
        /parejas_zona_id_torneo_id_fkey|Foreign key/i,
      );
    });

    it('acepta partidos y zonas con parejas del mismo torneo', async () => {
      const e = await escenario();
      await prisma.pareja.update({
        where: { id: e.parejaA1 },
        data: { zonaId: e.zonaA, ordenEnZona: 1 },
      });
      await expect(
        prisma.partido.create({
          data: {
            torneoId: e.torneoA,
            numero: 1,
            zonaId: e.zonaA,
            pareja1Id: e.parejaA1,
            pareja2Id: e.parejaA2,
          },
        }),
      ).resolves.toBeDefined();
    });

    it('rechaza un partido que es de zona y de llave a la vez, o de ninguna', async () => {
      const e = await escenario();
      await rechaza(
        prisma.partido.create({
          data: { torneoId: e.torneoA, numero: 1, zonaId: e.zonaA, ronda: 'FINAL' },
        }),
        /partidos_check/,
      );
      await rechaza(
        prisma.partido.create({ data: { torneoId: e.torneoA, numero: 2 } }),
        /partidos_check/,
      );
    });
  });

  describe('resultado sin las dos parejas', () => {
    async function dosParejas(): Promise<{ torneoId: string; p1: string; p2: string }> {
      const { duenoId, torneoId } = await crearBase();
      const js = await Promise.all([1, 2, 3, 4].map(() => crearJugador(duenoId)));
      return {
        torneoId,
        p1: await crearPareja(torneoId, [js[0], js[1]]),
        p2: await crearPareja(torneoId, [js[2], js[3]]),
      };
    }

    it('rechaza cargar un resultado si falta una pareja', async () => {
      const { torneoId, p1 } = await dosParejas();
      await rechaza(
        prisma.partido.create({
          data: {
            torneoId,
            numero: 1,
            ronda: 'SEMIFINAL',
            pareja1Id: p1,
            resultado: 'NORMAL',
            ganador: 1,
          },
        }),
        /partidos_check/,
      );
      await rechaza(
        prisma.partido.create({
          data: { torneoId, numero: 2, ronda: 'SEMIFINAL', resultado: 'WO', ganador: 2 },
        }),
        /partidos_check/,
      );
    });

    it('rechaza un resultado sin ganador y un ganador sin resultado', async () => {
      const { torneoId, p1, p2 } = await dosParejas();
      const datos = { torneoId, ronda: 'FINAL' as const, pareja1Id: p1, pareja2Id: p2 };
      await rechaza(
        prisma.partido.create({ data: { ...datos, numero: 1, resultado: 'NORMAL' } }),
        /partidos_check/,
      );
      await rechaza(
        prisma.partido.create({ data: { ...datos, numero: 2, ganador: 1 } }),
        /partidos_check/,
      );
    });

    it('rechaza una pareja enfrentada a si misma', async () => {
      const { torneoId, p1 } = await dosParejas();
      await rechaza(
        prisma.partido.create({
          data: { torneoId, numero: 1, ronda: 'FINAL', pareja1Id: p1, pareja2Id: p1 },
        }),
        /partidos_check/,
      );
    });

    it('acepta partidos sin parejas ni resultado y con resultado y las dos parejas', async () => {
      const { torneoId, p1, p2 } = await dosParejas();
      await expect(
        prisma.partido.create({ data: { torneoId, numero: 1, ronda: 'FINAL' } }),
      ).resolves.toBeDefined();
      const jugado = await prisma.partido.create({
        data: {
          torneoId,
          numero: 2,
          ronda: 'SEMIFINAL',
          pareja1Id: p1,
          pareja2Id: p2,
          resultado: 'NORMAL',
          ganador: 1,
        },
      });
      await expect(
        prisma.setPartido.create({
          data: { partidoId: jugado.id, numero: 1, games1: 6, games2: 3 },
        }),
      ).resolves.toBeDefined();
    });

    it('rechaza sets con games iguales o fuera de 0 a 7', async () => {
      const { torneoId } = await dosParejas();
      const partido = await prisma.partido.create({
        data: { torneoId, numero: 1, ronda: 'FINAL' },
      });
      const crear = (numero: number, games1: number, games2: number): Promise<unknown> =>
        prisma.setPartido.create({ data: { partidoId: partido.id, numero, games1, games2 } });
      await rechaza(crear(1, 6, 6), /sets_check/);
      await rechaza(crear(1, 8, 6), /games1_check/);
      await rechaza(crear(4, 6, 2), /numero_check/);
    });
  });

  describe('otras restricciones del script', () => {
    it('un torneo solo puede ser del tipo de su circuito', async () => {
      const { circuitoId, complejoId } = await crearBase('MASCULINO');
      await rechaza(crearTorneo(circuitoId, complejoId, { tipo: 'MIXTO' }), /foreign key/i);
      await expect(
        crearTorneo(circuitoId, complejoId, { tipo: 'MASCULINO' }),
      ).resolves.toBeDefined();
    });

    it('un torneo con la inscripcion abierta necesita su codigo publico', async () => {
      const { circuitoId, complejoId } = await crearBase();
      await rechaza(
        prisma.torneo.create({
          data: {
            circuitoId,
            complejoId,
            nombre: 'Sin codigo',
            tipo: 'MIXTO',
            estado: 'INSCRIPCION_ABIERTA',
            cupoParejas: 8,
            inscripcionCierraEn: new Date('2026-03-01T12:00:00Z'),
          },
        }),
        /torneos_check/,
      );
    });

    it('una jornada dura al menos 90 minutos', async () => {
      const { torneoId } = await crearBase();
      const inicio = new Date('2026-03-07T15:00:00Z');
      await rechaza(
        prisma.jornada.create({
          data: { torneoId, inicio, fin: new Date(inicio.getTime() + 89 * 60_000) },
        }),
        /jornadas_check/,
      );
      await expect(
        prisma.jornada.create({
          data: { torneoId, inicio, fin: new Date(inicio.getTime() + 90 * 60_000) },
        }),
      ).resolves.toBeDefined();
    });

    it('la letra de una zona va de la A a la P y no se repite en el torneo', async () => {
      const { torneoId } = await crearBase();
      await prisma.zona.create({ data: { torneoId, letra: 'A' } });
      await rechaza(prisma.zona.create({ data: { torneoId, letra: 'A' } }), /torneo_id.*letra/);
      await rechaza(prisma.zona.create({ data: { torneoId, letra: 'Q' } }), /zonas_letra_check/);
      await rechaza(prisma.zona.create({ data: { torneoId, letra: 'b' } }), /zonas_letra_check/);
      await expect(prisma.zona.create({ data: { torneoId, letra: 'P' } })).resolves.toBeDefined();
    });
  });

  describe('RN-15: vista ranking', () => {
    it('RN-15: ordena por puntos, luego titulos, luego finales, y repite el puesto en un empate total', async () => {
      const base = await crearBase();
      const nuevo = async (): Promise<string> =>
        (await crearTorneo(base.circuitoId, base.complejoId, { estado: 'FINALIZADO' })).id;
      const [t1, t2, t3] = [await nuevo(), await nuevo(), await nuevo()];
      const [a, b, c, d, e] = await Promise.all(
        [1, 2, 3, 4, 5].map(() => crearJugador(base.duenoId)),
      );
      const punto = (
        torneoId: string,
        jugadorId: string,
        instancia: Instancia,
        puntos: number,
        anio = 2026,
      ): {
        torneoId: string;
        jugadorId: string;
        instancia: Instancia;
        puntos: number;
        anio: number;
      } => ({
        torneoId,
        jugadorId,
        instancia,
        puntos,
        anio,
      });
      await prisma.puntaje.createMany({
        data: [
          // A: 120 puntos, 1 titulo, 1 final.
          punto(t1, a, 'CAMPEON', 100),
          punto(t2, a, 'ZONA', 20),
          // B: 120 puntos, 0 titulos, 1 final.
          punto(t1, b, 'FINALISTA', 70),
          punto(t2, b, 'SEMIFINAL', 50),
          // C y D: 120 puntos, sin titulos ni finales: empatan en todo.
          punto(t1, c, 'SEMIFINAL', 50),
          punto(t2, c, 'CUARTOS', 40),
          punto(t3, c, 'OCTAVOS', 30),
          punto(t1, d, 'SEMIFINAL', 50),
          punto(t2, d, 'CUARTOS', 40),
          punto(t3, d, 'OCTAVOS', 30),
          // E: 130 puntos, el primero aunque no tenga titulos.
          punto(t3, e, 'SEMIFINAL', 130),
          // Otro anio: otra tabla.
          punto(t1, e, 'ZONA', 5, 2025),
        ],
      });
      // El mismo jugador no puede repetirse en un torneo (clave primaria de puntajes).
      await rechaza(
        prisma.puntaje.create({ data: punto(t1, a, 'ZONA', 1) }),
        /puntajes_pkey|Unique constraint/i,
      );

      const filas = await prisma.$queryRaw<FilaRanking[]>`
        SELECT jugador_id, puntos, titulos, finales, puesto
        FROM ranking
        WHERE circuito_id = ${base.circuitoId}::uuid AND anio = 2026 AND tipo = 'MIXTO'::tipo_torneo`;
      const puesto = (id: string): number | undefined =>
        filas.find((f) => f.jugador_id === id)?.puesto;
      expect(filas).toHaveLength(5);
      expect([puesto(e), puesto(a), puesto(b), puesto(c), puesto(d)]).toEqual([1, 2, 3, 4, 4]);
      expect(filas.find((f) => f.jugador_id === a)).toMatchObject({
        puntos: 120,
        titulos: 1,
        finales: 1,
      });
      expect(filas.find((f) => f.jugador_id === b)).toMatchObject({
        puntos: 120,
        titulos: 0,
        finales: 1,
      });

      const otroAnio = await prisma.$queryRaw<FilaRanking[]>`
        SELECT jugador_id, puntos, titulos, finales, puesto
        FROM ranking WHERE circuito_id = ${base.circuitoId}::uuid AND anio = 2025`;
      expect(otroAnio).toEqual([{ jugador_id: e, puntos: 5, titulos: 0, finales: 0, puesto: 1 }]);
    });
  });
});

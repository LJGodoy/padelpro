import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  aIsoArgentina,
  circuitoSchema,
  complejoSchema,
  respuestaErrorSchema,
  sesionSchema,
  torneoSchema,
  z,
  type Torneo,
} from '@padelpro/shared';
import { PrismaClient, type EstadoTorneo } from '@prisma/client';
import { AppModule } from '../../src/app.module';
import { configurarApp } from '../../src/common/configurar-app';
import { jpegDePrueba, pngDePrueba } from '../jpeg-de-prueba';

// Contra padelpro_test. Datos inventados.
process.env.JWT_ACCESS_SECRET = 'secreto-de-prueba';

const prisma = new PrismaClient();
let app: INestApplication;
let base: string;

interface Resultado {
  status: number;
  cuerpo: unknown;
}

// Un Buffer viaja crudo como image/jpeg (aunque no lo sea); lo demás, como JSON.
async function pedir(
  metodo: string,
  ruta: string,
  credencial?: string,
  cuerpo?: unknown,
): Promise<Resultado> {
  const binario = Buffer.isBuffer(cuerpo);
  const headers: Record<string, string> = {
    'content-type': binario ? 'image/jpeg' : 'application/json',
  };
  if (credencial) headers.authorization = `Bearer ${credencial}`;
  const r = await fetch(`${base}${ruta}`, {
    method: metodo,
    headers,
    body:
      cuerpo === undefined || metodo === 'GET'
        ? undefined
        : binario
          ? new Uint8Array(cuerpo)
          : JSON.stringify(cuerpo),
  });
  const texto = await r.text();
  return { status: r.status, cuerpo: texto ? JSON.parse(texto) : undefined };
}

const codigo = (r: Resultado): string => respuestaErrorSchema.parse(r.cuerpo).error.code;
const campos = (r: Resultado): string[] =>
  respuestaErrorSchema.parse(r.cuerpo).error.details.map((d) => d.field);
const torneo = (r: Resultado): Torneo => {
  expect([200, 201]).toContain(r.status);
  return torneoSchema.parse(r.cuerpo);
};

async function dueno(email: string): Promise<string> {
  const r = await pedir('POST', '/auth/registro', undefined, {
    nombre: 'Ana',
    apellido: 'Inventada',
    email,
    password: 'clave-segura-1',
  });
  return sesionSchema.parse(r.cuerpo).accessToken;
}

async function nuevoCircuito(token: string, tipo = 'MASCULINO'): Promise<string> {
  const r = await pedir('POST', '/circuitos', token, {
    nombre: 'Liga',
    tipo,
    tipoCategoria: 'PURA',
    valorCategoria: 5,
  });
  return circuitoSchema.parse(r.cuerpo).id;
}

// Complejo con sus canchas; devuelve el id del complejo y los de sus canchas.
async function nuevoComplejo(
  token: string,
  canchas: number,
): Promise<{ id: string; canchas: string[] }> {
  const { id } = complejoSchema.parse(
    (await pedir('POST', '/complejos', token, { nombre: 'Club', direccion: 'Calle 1' })).cuerpo,
  );
  const ids: string[] = [];
  for (let i = 1; i <= canchas; i++) {
    const r = await pedir('POST', `/complejos/${id}/canchas`, token, { nombre: `Cancha ${i}` });
    ids.push(z.object({ id: z.string() }).parse(r.cuerpo).id);
  }
  return { id, canchas: ids };
}

const DIA = 86_400_000;
const HORA = 3_600_000;
// Fechas relativas a hoy, en hora argentina como las manda la web.
const enDias = (dias: number, horas = 0): string =>
  aIsoArgentina(new Date(Math.floor(Date.now() / DIA) * DIA + dias * DIA + horas * HORA));
const jornada = (horas: number, dia = 20): { inicio: string; fin: string } => ({
  inicio: enDias(dia, 12),
  fin: enDias(dia, 12 + horas),
});

let ana: string;
let beto: string;
let circuitoAna: string;
let sedeAna: { id: string; canchas: string[] };

const entrada = (extra: object = {}): Record<string, unknown> => ({
  circuitoId: circuitoAna,
  complejoId: sedeAna.id,
  nombre: 'Apertura',
  cupoParejas: 8,
  inscripcionCierraEn: enDias(10),
  jornadas: [jornada(9)],
  ...extra,
});

const crear = async (extra: object = {}): Promise<Torneo> =>
  torneo(await pedir('POST', '/torneos', ana, entrada(extra)));

// Lleva un torneo a un estado sin pasar por la API (las operaciones de esos cambios son de otras partes).
async function forzarEstado(id: string, estado: EstadoTorneo, cierre?: Date): Promise<void> {
  await prisma.torneo.update({
    where: { id },
    data: {
      estado,
      codigoPublico: `prueba-${id.slice(0, 8)}`,
      finalizadoEn: estado === 'FINALIZADO' ? new Date() : null,
      ...(cierre && { inscripcionCierraEn: cierre }),
    },
  });
}

// Los dueños, su circuito y su sede se crean una vez; entre pruebas solo se borran los torneos.
// Con DELETE y no TRUNCATE: un TRUNCATE por prueba crea miles de archivos y vuelve lentos los
// checkpoints de la base de Docker, al punto de que otros archivos de prueba se pasaban de tiempo.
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
  circuitoAna = await nuevoCircuito(ana);
  sedeAna = await nuevoComplejo(ana, 2);
});

beforeEach(async () => {
  await prisma.partido.deleteMany();
  await prisma.pareja.deleteMany();
  await prisma.torneo.deleteMany();
});

afterAll(async () => {
  await prisma.$executeRawUnsafe('TRUNCATE usuarios CASCADE');
  await prisma.$executeRawUnsafe('TRUNCATE intentos');
  await prisma.$disconnect();
  await app.close();
});

const ID = '00000000-0000-4000-8000-000000000000';

describe('sin sesión', () => {
  it.each([
    ['GET', '/torneos'],
    ['POST', '/torneos'],
    ['GET', `/torneos/${ID}`],
    ['PATCH', `/torneos/${ID}`],
    ['PUT', `/torneos/${ID}/banner`],
    ['DELETE', `/torneos/${ID}/banner`],
    ['POST', `/torneos/${ID}/abrir-inscripcion`],
  ])('%s %s responde 401 NO_AUTENTICADO', async (metodo, ruta) => {
    const r = await pedir(metodo, ruta, undefined, {});
    expect([r.status, codigo(r)]).toEqual([401, 'NO_AUTENTICADO']);
  });
});

describe('crear y ver', () => {
  it('crea en borrador (201) con todas las canchas de la sede y las fechas en hora argentina', async () => {
    const r = await pedir('POST', '/torneos', ana, entrada());
    expect(r.status).toBe(201);
    const t = torneoSchema.parse(r.cuerpo);
    expect(t).toMatchObject({
      nombre: 'Apertura',
      estado: 'BORRADOR',
      codigoPublico: null,
      bannerId: null,
      parejasConfirmadas: 0,
      inscripcionCierraEn: enDias(10),
      jornadas: [jornada(9)],
    });
    expect(t.inscripcionCierraEn).toMatch(/-03:00$/);
    expect([...t.canchaIds].sort()).toEqual([...sedeAna.canchas].sort());

    expect(torneo(await pedir('GET', `/torneos/${t.id}`, ana))).toEqual(t);
    const lista = z.array(torneoSchema).parse((await pedir('GET', '/torneos', ana)).cuerpo);
    expect(lista.map((x) => x.id)).toEqual([t.id]);
  });

  it('RN-04: el torneo toma el tipo de su circuito y no el que mande el pedido', async () => {
    for (const tipo of ['FEMENINO', 'MASCULINO', 'MIXTO']) {
      const circuitoId = await nuevoCircuito(ana, tipo);
      const r = await pedir('POST', '/torneos', ana, entrada({ circuitoId, tipo: 'LIBRE' }));
      expect([r.status, torneo(r).tipo]).toEqual([201, tipo]);
      const guardado = await prisma.torneo.findUniqueOrThrow({ where: { id: torneo(r).id } });
      expect(guardado.tipo).toBe(tipo);
    }
  });

  it('con datos inválidos responde VALIDACION con el campo', async () => {
    const casos: Array<[object, string]> = [
      [{ cupoParejas: 2 }, 'cupoParejas'],
      [{ cupoParejas: 65 }, 'cupoParejas'],
      [{ nombre: '' }, 'nombre'],
      [{ jornadas: [] }, 'jornadas'],
      [{ jornadas: [{ inicio: enDias(20, 12), fin: enDias(20, 13) }] }, 'jornadas.0.fin'],
      [{ jornadas: [jornada(3), jornada(4)] }, 'jornadas.1.inicio'],
      [{ inscripcionCierraEn: '2026-12-12 19:00' }, 'inscripcionCierraEn'],
      [{ inscripcionCierraEn: enDias(-1) }, 'inscripcionCierraEn'],
      [{ canchaIds: [] }, 'canchaIds'],
      [{ canchaIds: [sedeAna.canchas[0], sedeAna.canchas[0]] }, 'canchaIds'],
    ];
    for (const [extra, campo] of casos) {
      const r = await pedir('POST', '/torneos', ana, entrada(extra));
      expect([r.status, codigo(r), campos(r)]).toEqual([400, 'VALIDACION', [campo]]);
    }
    expect(await prisma.torneo.count()).toBe(0);
  });

  it('filtra la lista por circuito y por estado', async () => {
    const otroCircuito = await nuevoCircuito(ana);
    const a = await crear();
    const b = await crear({ circuitoId: otroCircuito });
    await pedir('POST', `/torneos/${b.id}/abrir-inscripcion`, ana, {});
    const ids = async (q: string): Promise<string[]> =>
      z
        .array(torneoSchema)
        .parse((await pedir('GET', `/torneos${q}`, ana)).cuerpo)
        .map((t) => t.id);
    expect(await ids(`?circuitoId=${circuitoAna}`)).toEqual([a.id]);
    expect(await ids('?estado=INSCRIPCION_ABIERTA')).toEqual([b.id]);
    expect(codigo(await pedir('GET', '/torneos?estado=OTRO', ana))).toBe('VALIDACION');
  });
});

describe('canchas (RF-07)', () => {
  it('acepta canchas de varios complejos con al menos una de la sede principal', async () => {
    const otro = await nuevoComplejo(ana, 2);
    const canchaIds = [sedeAna.canchas[1], ...otro.canchas];
    const t = await crear({ canchaIds });
    expect([...t.canchaIds].sort()).toEqual([...canchaIds].sort());
  });

  it('sin una cancha de la sede principal no se guarda', async () => {
    const otro = await nuevoComplejo(ana, 2);
    const r = await pedir('POST', '/torneos', ana, entrada({ canchaIds: otro.canchas }));
    expect([r.status, codigo(r), campos(r)]).toEqual([400, 'VALIDACION', ['canchaIds']]);

    const sinCanchas = await nuevoComplejo(ana, 0);
    const vacia = await pedir('POST', '/torneos', ana, entrada({ complejoId: sinCanchas.id }));
    expect(campos(vacia)).toEqual(['canchaIds']);
    expect(await prisma.torneo.count()).toBe(0);

    const t = await crear();
    const sinSede = await pedir('PATCH', `/torneos/${t.id}`, ana, { canchaIds: otro.canchas });
    expect(campos(sinSede)).toEqual(['canchaIds']);
  });

  it('al cambiar la sede sin elegir canchas usa todas las de la sede nueva', async () => {
    const otro = await nuevoComplejo(ana, 3);
    const t = await crear();
    const editado = torneo(await pedir('PATCH', `/torneos/${t.id}`, ana, { complejoId: otro.id }));
    expect(editado.complejoId).toBe(otro.id);
    expect([...editado.canchaIds].sort()).toEqual([...otro.canchas].sort());
  });
});

describe('datos de otro dueño (ADR-09)', () => {
  it('no se puede usar un circuito, complejo o cancha de otro dueño', async () => {
    const circuitoBeto = await nuevoCircuito(beto);
    const complejoBeto = await nuevoComplejo(beto, 1);
    const casos = [
      { circuitoId: circuitoBeto },
      { complejoId: complejoBeto.id },
      { canchaIds: [sedeAna.canchas[0], complejoBeto.canchas[0]] },
      { circuitoId: ID },
      { canchaIds: [sedeAna.canchas[0], ID] },
    ];
    for (const extra of casos) {
      const r = await pedir('POST', '/torneos', ana, entrada(extra));
      expect([r.status, codigo(r)]).toEqual([404, 'NO_ENCONTRADO']);
    }
    expect(await prisma.torneo.count()).toBe(0);

    const t = await crear();
    for (const extra of casos.slice(0, 3)) {
      const r = await pedir('PATCH', `/torneos/${t.id}`, ana, extra);
      expect([r.status, codigo(r)]).toEqual([404, 'NO_ENCONTRADO']);
    }
  });

  it('otro dueño no ve ni modifica el torneo: responde como si no existiera', async () => {
    const t = await crear();
    const ajeno = await pedir('GET', `/torneos/${t.id}`, beto);
    expect([ajeno.status, codigo(ajeno)]).toEqual([404, 'NO_ENCONTRADO']);
    expect((await pedir('GET', `/torneos/${ID}`, beto)).cuerpo).toEqual(ajeno.cuerpo);
    expect((await pedir('GET', '/torneos', beto)).cuerpo).toEqual([]);

    const intentos: Array<[string, string, unknown]> = [
      ['PATCH', `/torneos/${t.id}`, { nombre: 'Robado' }],
      ['PUT', `/torneos/${t.id}/banner`, jpegDePrueba(800)],
      ['DELETE', `/torneos/${t.id}/banner`, undefined],
      ['POST', `/torneos/${t.id}/abrir-inscripcion`, {}],
    ];
    for (const [metodo, ruta, cuerpo] of intentos) {
      const r = await pedir(metodo, ruta, beto, cuerpo);
      expect([r.status, codigo(r)]).toEqual([404, 'NO_ENCONTRADO']);
    }
    const guardado = await prisma.torneo.findUniqueOrThrow({ where: { id: t.id } });
    expect([guardado.nombre, guardado.estado]).toEqual(['Apertura', 'BORRADOR']);
    expect(await prisma.banner.count()).toBe(0);
  });
});

describe('aviso de turnos (RF-32, RF-37)', () => {
  const avisos = (t: Torneo): string[] => t.avisos.map((a) => a.codigo);
  const unaCancha = (): object => ({ canchaIds: [sedeAna.canchas[0]] });

  it('un torneo de 8 parejas con 10 turnos avisa; con 11, no', async () => {
    // 8 parejas = 11 partidos. Una cancha: 15 h = 10 turnos, 16,5 h = 11.
    const diez = await crear({ ...unaCancha(), jornadas: [jornada(15)] });
    expect(diez.avisos).toEqual([
      { codigo: 'TURNOS_INSUFICIENTES', mensaje: expect.stringContaining('10') },
    ]);
    // Otro día: no comparte horarios con el anterior.
    const once = await crear({ ...unaCancha(), jornadas: [jornada(16.5, 22)] });
    expect(once.avisos).toEqual([]);
  });

  it('suma otro borrador que comparte canchas y horarios, y deja de sumarlo al abrirlo', async () => {
    const a = await crear({ ...unaCancha(), jornadas: [jornada(16.5)] });
    expect(avisos(a)).toEqual([]);
    const b = await crear({ ...unaCancha(), jornadas: [jornada(16.5)], cupoParejas: 3 });
    // 11 + 3 partidos para los mismos 11 turnos.
    expect(avisos(b)).toEqual(['TURNOS_INSUFICIENTES']);
    expect(avisos(torneo(await pedir('GET', `/torneos/${a.id}`, ana)))).toEqual([
      'TURNOS_INSUFICIENTES',
    ]);

    // Otro día no comparte horarios.
    await pedir('PATCH', `/torneos/${b.id}`, ana, { jornadas: [jornada(16.5, 21)] });
    expect(avisos(torneo(await pedir('GET', `/torneos/${a.id}`, ana)))).toEqual([]);

    await pedir('PATCH', `/torneos/${b.id}`, ana, { jornadas: [jornada(16.5)] });
    await pedir('POST', `/torneos/${b.id}/abrir-inscripcion`, ana, {});
    expect(avisos(torneo(await pedir('GET', `/torneos/${a.id}`, ana)))).toEqual([]);
  });
});

describe('abrir la inscripción (RF-09, RF-35)', () => {
  it('pasa a inscripción abierta con un código público distinto en cada torneo', async () => {
    const codigos = new Set<string | null>();
    for (let i = 0; i < 3; i++) {
      const t = await crear();
      const abierto = torneo(await pedir('POST', `/torneos/${t.id}/abrir-inscripcion`, ana, {}));
      expect(abierto.estado).toBe('INSCRIPCION_ABIERTA');
      expect(abierto.codigoPublico).toMatch(/^[A-Za-z0-9_-]{20}$/);
      codigos.add(abierto.codigoPublico);
    }
    expect(codigos.size).toBe(3);
  });

  it('acepta otra fecha de cierre, que tiene que ser futura', async () => {
    const t = await crear();
    const pasada = await pedir('POST', `/torneos/${t.id}/abrir-inscripcion`, ana, {
      inscripcionCierraEn: enDias(-1),
    });
    expect([pasada.status, campos(pasada)]).toEqual([400, ['inscripcionCierraEn']]);
    const r = await pedir('POST', `/torneos/${t.id}/abrir-inscripcion`, ana, {
      inscripcionCierraEn: enDias(5),
    });
    expect(torneo(r).inscripcionCierraEn).toBe(enDias(5));
  });

  it.each(['INSCRIPCION_ABIERTA', 'EN_JUEGO', 'FINALIZADO', 'CANCELADO'] as const)(
    'desde %s responde ESTADO_INVALIDO',
    async (estado) => {
      const t = await crear();
      await forzarEstado(t.id, estado);
      const r = await pedir('POST', `/torneos/${t.id}/abrir-inscripcion`, ana, {
        inscripcionCierraEn: enDias(5),
      });
      expect([r.status, codigo(r)]).toEqual([409, 'ESTADO_INVALIDO']);
      expect((await prisma.torneo.findUniqueOrThrow({ where: { id: t.id } })).estado).toBe(estado);
    },
  );

  it('ADR-06: vencida la fecha cuenta como cerrada; se reabre con otra fecha, mismo link y sin fixture', async () => {
    const t = await crear();
    const abierto = torneo(await pedir('POST', `/torneos/${t.id}/abrir-inscripcion`, ana, {}));
    await prisma.torneo.update({
      where: { id: t.id },
      data: { inscripcionCierraEn: new Date(Date.now() - 1000) },
    });
    const zona = await prisma.zona.create({ data: { torneoId: t.id, letra: 'A' } });
    await prisma.pareja.create({
      data: {
        torneoId: t.id,
        origen: 'LINK',
        estado: 'CONFIRMADA',
        zonaId: zona.id,
        ordenEnZona: 1,
        sorteo: 7,
      },
    });
    await prisma.partido.create({ data: { torneoId: t.id, numero: 1, zonaId: zona.id } });

    const vencido = torneo(await pedir('GET', `/torneos/${t.id}`, ana));
    expect(vencido.estado).toBe('INSCRIPCION_CERRADA');
    const sinFecha = await pedir('POST', `/torneos/${t.id}/abrir-inscripcion`, ana, {});
    expect(campos(sinFecha)).toEqual(['inscripcionCierraEn']);
    const cambiarFecha = await pedir('PATCH', `/torneos/${t.id}`, ana, {
      inscripcionCierraEn: enDias(5),
    });
    expect([cambiarFecha.status, codigo(cambiarFecha)]).toEqual([409, 'ESTADO_INVALIDO']);

    const reabierto = torneo(
      await pedir('POST', `/torneos/${t.id}/abrir-inscripcion`, ana, {
        inscripcionCierraEn: enDias(5),
      }),
    );
    expect(reabierto).toMatchObject({
      estado: 'INSCRIPCION_ABIERTA',
      codigoPublico: abierto.codigoPublico,
      parejasConfirmadas: 1,
    });
    expect(await prisma.zona.count()).toBe(0);
    expect(await prisma.partido.count()).toBe(0);
    expect(await prisma.pareja.findFirstOrThrow()).toMatchObject({
      zonaId: null,
      ordenEnZona: null,
      sorteo: null,
    });
  });
});

describe('editar (PATCH)', () => {
  it('en borrador cambia todo', async () => {
    const otroCircuito = await nuevoCircuito(ana, 'MIXTO');
    const t = await crear();
    expect(t.tipo).toBe('MASCULINO');
    const r = await pedir('PATCH', `/torneos/${t.id}`, ana, {
      circuitoId: otroCircuito,
      nombre: 'Clausura',
      cupoParejas: 16,
      inscripcionCierraEn: enDias(12),
      jornadas: [jornada(10), jornada(10, 21)],
      canchaIds: [sedeAna.canchas[0]],
    });
    expect(torneo(r)).toMatchObject({
      circuitoId: otroCircuito,
      nombre: 'Clausura',
      tipo: 'MIXTO',
      cupoParejas: 16,
      inscripcionCierraEn: enDias(12),
      jornadas: [jornada(10), jornada(10, 21)],
      canchaIds: [sedeAna.canchas[0]],
    });
  });

  it('con la inscripción abierta no cambia el circuito, pero sí el resto', async () => {
    const t = await crear();
    await pedir('POST', `/torneos/${t.id}/abrir-inscripcion`, ana, {});
    const r409 = await pedir('PATCH', `/torneos/${t.id}`, ana, {
      circuitoId: await nuevoCircuito(ana),
    });
    expect([r409.status, codigo(r409)]).toEqual([409, 'ESTADO_INVALIDO']);
    // El formulario entero, con el circuito sin cambios, se acepta.
    const r = await pedir('PATCH', `/torneos/${t.id}`, ana, entrada({ nombre: 'Nuevo' }));
    expect(torneo(r)).toMatchObject({ nombre: 'Nuevo', estado: 'INSCRIPCION_ABIERTA' });
  });

  it.each(['EN_JUEGO', 'FINALIZADO', 'CANCELADO'] as const)(
    'en %s responde ESTADO_INVALIDO',
    async (estado) => {
      const t = await crear();
      await forzarEstado(t.id, estado);
      const r = await pedir('PATCH', `/torneos/${t.id}`, ana, { nombre: 'Otro' });
      expect([r.status, codigo(r)]).toEqual([409, 'ESTADO_INVALIDO']);
    },
  );

  it('el cupo no puede quedar por debajo de las parejas confirmadas', async () => {
    const t = await crear();
    for (const estado of ['CONFIRMADA', 'CONFIRMADA', 'CONFIRMADA', 'CONFIRMADA', 'ANOTADA']) {
      await prisma.pareja.create({
        data: { torneoId: t.id, origen: 'MANUAL', estado: estado as 'CONFIRMADA' },
      });
    }
    const r = await pedir('PATCH', `/torneos/${t.id}`, ana, { cupoParejas: 3 });
    expect([r.status, campos(r)]).toEqual([400, ['cupoParejas']]);
    expect(torneo(await pedir('PATCH', `/torneos/${t.id}`, ana, { cupoParejas: 4 }))).toMatchObject(
      { cupoParejas: 4, parejasConfirmadas: 4 },
    );
  });
});

describe('banner (RF-36, ADR-16)', () => {
  it('sube un JPEG válido, lo cambia con otro id y lo quita', async () => {
    const t = await crear();
    const imagen = jpegDePrueba(1080, 600, 512_000);
    const subido = torneo(await pedir('PUT', `/torneos/${t.id}/banner`, ana, imagen));
    expect(subido.bannerId).not.toBeNull();
    const guardado = await prisma.banner.findUniqueOrThrow({ where: { torneoId: t.id } });
    expect(Buffer.from(guardado.imagen).equals(imagen)).toBe(true);

    const cambiado = torneo(await pedir('PUT', `/torneos/${t.id}/banner`, ana, jpegDePrueba(400)));
    expect(cambiado.bannerId).not.toBe(subido.bannerId);
    expect(await prisma.banner.count()).toBe(1);

    const quitado = await pedir('DELETE', `/torneos/${t.id}/banner`, ana);
    expect([quitado.status, quitado.cuerpo]).toEqual([204, undefined]);
    expect(torneo(await pedir('GET', `/torneos/${t.id}`, ana)).bannerId).toBeNull();
    expect(await prisma.banner.count()).toBe(0);
  });

  it.each([
    ['un PNG renombrado', pngDePrueba()],
    ['un JPEG de más de 500 KB', jpegDePrueba(800, 400, 512_001)],
    ['un JPEG de más de 1080 px de ancho', jpegDePrueba(1081)],
    ['un cuerpo vacío', Buffer.alloc(0)],
  ])('rechaza %s con VALIDACION', async (_caso, imagen) => {
    const t = await crear();
    const r = await pedir('PUT', `/torneos/${t.id}/banner`, ana, imagen);
    expect([r.status, codigo(r), campos(r)]).toEqual([400, 'VALIDACION', ['banner']]);
    expect(await prisma.banner.count()).toBe(0);
  });

  it('rechaza un JSON en lugar de la imagen', async () => {
    const t = await crear();
    const r = await pedir('PUT', `/torneos/${t.id}/banner`, ana, { imagen: 'x' });
    expect([r.status, codigo(r)]).toEqual([400, 'VALIDACION']);
  });

  it('se puede cambiar con el torneo en juego', async () => {
    const t = await crear();
    await forzarEstado(t.id, 'EN_JUEGO');
    expect((await pedir('PUT', `/torneos/${t.id}/banner`, ana, jpegDePrueba(600))).status).toBe(
      200,
    );
  });
});

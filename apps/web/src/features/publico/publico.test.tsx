import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { fijarSesion } from '../../api/cliente';
import { errorApi, json, sesionPrueba } from '../../pruebas-http';

beforeEach(() => fijarSesion(null));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const bannerId = '6f1c1b0e-0000-4000-8000-0000000000b1';
const torneo = {
  nombre: 'Copa Verano',
  tipo: 'MASCULINO',
  estado: 'INSCRIPCION_ABIERTA',
  circuito: { nombre: 'Apertura', slug: 'apertura', tipoCategoria: 'PURA', valorCategoria: 7 },
  complejo: { nombre: 'Padel Norte', direccion: 'Av. Siempre Viva 123' },
  otrosComplejos: [{ nombre: 'Padel Sur', direccion: 'Calle Falsa 456' }],
  inscripcionCierraEn: '2099-01-05T18:00:00-03:00',
  cupoParejas: 8,
  parejasConfirmadas: 3,
  bannerId: null as string | null,
  jornadas: [{ inicio: '2099-01-10T19:00:00-03:00', fin: '2099-01-10T21:00:00-03:00' }],
  fixture: null,
};
const pareja = { parejaId: '6f1c1b0e-0000-4000-8000-0000000000c1', listaDeEspera: false };
const NO_ESTA = [{ field: 'dni', message: 'No está.' }];

type Cuerpo = { dni?: string; jugadores?: Record<string, string>[] };
type Responder = (cuerpo: Cuerpo) => Response;

/** fetch simulado: responde según método y ruta (sin /api/v1) y deja ver cada pedido. */
function api(rutas: Record<string, Responder>) {
  const simulado = vi.fn((url: string, init?: RequestInit) => {
    const responder = rutas[`${init?.method ?? 'GET'} ${url.replace('/api/v1', '')}`];
    if (!responder) throw new Error(`Pedido no previsto: ${url}`);
    return Promise.resolve(responder(init?.body ? JSON.parse(init.body as string) : {}));
  });
  vi.stubGlobal('fetch', simulado);
  return simulado;
}
const verTorneo = (cambios: Partial<typeof torneo> = {}) => ({
  'GET /publico/torneos/ABC': () => json(200, { ...torneo, ...cambios }),
});
const buscar = (cuerpo: Cuerpo) =>
  cuerpo.dni === '30123456'
    ? json(200, { nombre: 'Martín', inicialApellido: 'R' })
    : cuerpo.dni === '40999999'
      ? json(200, { nombre: 'Lucía', inicialApellido: 'G' })
      : errorApi(404, 'NO_ENCONTRADO', 'No está.', NO_ESTA as never);
const rutas = {
  'POST /publico/torneos/ABC/buscar-jugador': buscar,
  'POST /publico/torneos/ABC/parejas': () => json(201, pareja),
};

const abrir = (ruta: string) =>
  render(
    <MemoryRouter initialEntries={[ruta]}>
      <App />
    </MemoryRouter>,
  );
const jugador = (n: number) => screen.getByRole('region', { name: `Jugador ${n}` });
const campo = (n: number, etiqueta: string, valor: string) =>
  fireEvent.change(within(jugador(n)).getByLabelText(etiqueta), { target: { value: valor } });

async function yaJugue(n: number, dni: string, nombre: string) {
  campo(n, 'DNI', dni);
  fireEvent.click(within(jugador(n)).getByRole('button', { name: 'Buscar' }));
  expect(await within(jugador(n)).findByText(nombre)).toBeInTheDocument();
  fireEvent.click(within(jugador(n)).getByRole('button', { name: 'Sí, soy yo' }));
}
function soyNuevo(n: number, dni: string) {
  fireEvent.click(within(jugador(n)).getByRole('button', { name: 'Soy nuevo/a' }));
  campo(n, 'Nombre', 'Ana');
  campo(n, 'Apellido', 'Pérez');
  campo(n, 'DNI', dni);
  campo(n, 'Sexo', 'FEMENINO');
  campo(n, 'Categoría', '6');
  campo(n, 'Teléfono', '1155550000');
  fireEvent.click(within(jugador(n)).getByRole('button', { name: 'Guardar mis datos' }));
}
const inscribirse = () => screen.getByRole('button', { name: 'Inscribirse' });
/** La pareja completa: jugador 1 "Ya jugué" y jugador 2 "Soy nuevo/a". */
async function parejaCompleta() {
  await screen.findByRole('heading', { name: 'Inscripción' });
  await yaJugue(1, '30123456', 'Martín R.');
  soyNuevo(2, '27111222');
  await waitFor(() => expect(inscribirse()).toBeEnabled());
}

it('la portada muestra el banner completo, con texto alternativo, y los datos como texto', async () => {
  api(verTorneo({ bannerId }));
  const { container } = abrir('/t/ABC');
  const imagen = await screen.findByRole('img', { name: 'Banner del torneo Copa Verano' });
  expect(imagen).toHaveAttribute('src', `/api/v1/publico/banners/${bannerId}`);
  expect(imagen).toHaveClass('object-contain', 'w-full', 'h-auto');
  expect(container.querySelector('svg')).toBeNull();
  expect(screen.getByRole('heading', { name: 'Copa Verano' })).toBeInTheDocument();
  expect(screen.getByText('Apertura, Pura 7ma')).toBeInTheDocument();
  expect(screen.getByText('Masculino')).toBeInTheDocument();
  expect(screen.getByText('Padel Norte, Av. Siempre Viva 123')).toBeInTheDocument();
  expect(screen.getByText('Padel Sur, Calle Falsa 456')).toBeInTheDocument();
  expect(screen.getByText('10/01/2099 19:00 a 21:00')).toBeInTheDocument();
  expect(screen.getByText('05/01/2099 18:00')).toBeInTheDocument();
  expect(screen.getByText('3 confirmadas de 8 parejas')).toBeInTheDocument();
  expect(screen.getByText('Quedan 5 lugares')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Inscribirse' })).toHaveAttribute(
    'href',
    '/t/ABC/inscripcion',
  );
});

it('la portada sin banner muestra el dibujo de la paleta', async () => {
  api(verTorneo());
  const { container } = abrir('/t/ABC');
  await screen.findByRole('heading', { name: 'Copa Verano' });
  expect(screen.queryByRole('img')).toBeNull();
  expect(container.querySelector('svg')).not.toBeNull();
});

it('las rutas públicas no mandan la credencial ni intentan renovar la sesión', async () => {
  fijarSesion(sesionPrueba);
  const simulado = api({
    'GET /publico/torneos/ABC': () => errorApi(401, 'NO_AUTENTICADO', 'No.'),
  });
  abrir('/t/ABC');
  expect(await screen.findByRole('alert')).toBeInTheDocument();
  expect(simulado).toHaveBeenCalledTimes(1);
  expect(simulado.mock.calls[0]?.[1]?.headers).not.toHaveProperty('Authorization');
});

it('un torneo que no existe lo dice claro', async () => {
  api({ 'GET /publico/torneos/ABC': () => errorApi(404, 'NO_ENCONTRADO', 'No existe.') });
  abrir('/t/ABC');
  expect(await screen.findByText('No encontramos este torneo')).toBeInTheDocument();
});

it('con la inscripción cerrada lo dice y no muestra el formulario ni el botón', async () => {
  api(verTorneo({ estado: 'INSCRIPCION_CERRADA' }));
  abrir('/t/ABC');
  expect(await screen.findByText(/ya no recibe inscripciones/)).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Inscribirse' })).toBeNull();
});

it('entrando directo al formulario con la inscripción cerrada, tampoco hay formulario', async () => {
  api(verTorneo({ estado: 'INSCRIPCION_CERRADA' }));
  abrir('/t/ABC/inscripcion');
  expect(await screen.findByText('La inscripción está cerrada.')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Inscribirse' })).toBeNull();
  expect(screen.queryByLabelText('DNI')).toBeNull();
});

it('"Ya jugué": busca el DNI, muestra nombre e inicial para confirmar y deja cambiarlo', async () => {
  api({ ...verTorneo(), ...rutas });
  abrir('/t/ABC/inscripcion');
  await screen.findByRole('heading', { name: 'Inscripción' });
  expect(inscribirse()).toBeDisabled();
  expect(screen.getByText(/Usamos tus datos para organizar el torneo/)).toBeInTheDocument();
  await yaJugue(1, '30123456', 'Martín R.');
  expect(within(jugador(1)).getByText('Martín R.')).toBeInTheDocument();
  expect(inscribirse()).toBeDisabled();
  fireEvent.click(within(jugador(1)).getByRole('button', { name: /Cambiar/ }));
  expect(within(jugador(1)).getByLabelText('DNI')).toBeInTheDocument();
});

it('"Ya jugué" con un DNI que no está ofrece cargarlo como nuevo, con el DNI ya puesto', async () => {
  api({ ...verTorneo(), ...rutas });
  abrir('/t/ABC/inscripcion');
  await screen.findByRole('heading', { name: 'Inscripción' });
  campo(1, 'DNI', '27111222');
  fireEvent.click(within(jugador(1)).getByRole('button', { name: 'Buscar' }));
  expect(await screen.findByText('No encontramos ese DNI en el listado.')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Cargar mis datos como nuevo/a' }));
  expect(within(jugador(1)).getByLabelText('DNI')).toHaveValue('27111222');
  expect(within(jugador(1)).getByLabelText('Nombre')).toBeInTheDocument();
});

it('un DNI mal escrito se avisa sin llamar a la API', async () => {
  const simulado = api({ ...verTorneo(), ...rutas });
  abrir('/t/ABC/inscripcion');
  await screen.findByRole('heading', { name: 'Inscripción' });
  campo(1, 'DNI', '30.123.456');
  fireEvent.click(within(jugador(1)).getByRole('button', { name: 'Buscar' }));
  expect(await screen.findByText(/sin puntos/)).toBeInTheDocument();
  expect(simulado).toHaveBeenCalledTimes(1);
});

it('"Soy nuevo/a" pide los seis campos y marca los que faltan', async () => {
  api({ ...verTorneo(), ...rutas });
  abrir('/t/ABC/inscripcion');
  await screen.findByRole('heading', { name: 'Inscripción' });
  fireEvent.click(within(jugador(1)).getByRole('button', { name: 'Soy nuevo/a' }));
  fireEvent.click(within(jugador(1)).getByRole('button', { name: 'Guardar mis datos' }));
  await waitFor(() =>
    expect(within(jugador(1)).getByLabelText('Nombre')).toHaveAttribute('aria-invalid', 'true'),
  );
  for (const etiqueta of ['Apellido', 'DNI', 'Sexo', 'Categoría', 'Teléfono']) {
    expect(within(jugador(1)).getByLabelText(etiqueta)).toHaveAttribute('aria-invalid', 'true');
  }
});

it('con los dos jugadores cargados se inscribe y la pantalla final avisa del contacto', async () => {
  const simulado = api({ ...verTorneo(), ...rutas });
  abrir('/t/ABC/inscripcion');
  await parejaCompleta();
  expect(screen.queryByText(/lista de espera/)).toBeNull();
  fireEvent.click(inscribirse());
  expect(await screen.findByText('Tu pareja quedó anotada')).toBeInTheDocument();
  expect(screen.getByText(/El organizador los va a contactar/)).toBeInTheDocument();
  expect(screen.queryByText(/lista de espera/)).toBeNull();
  const envio = simulado.mock.calls.find(([url]) => url.endsWith('/parejas'));
  expect(JSON.parse(envio?.[1]?.body as string)).toEqual({
    jugadores: [
      { tipo: 'YA_JUGUE', dni: '30123456' },
      {
        tipo: 'SOY_NUEVO',
        nombre: 'Ana',
        apellido: 'Pérez',
        dni: '27111222',
        sexo: 'FEMENINO',
        categoria: 6,
        telefono: '1155550000',
      },
    ],
  });
});

it('con el cupo completo avisa de la lista de espera antes de enviar y después', async () => {
  api({
    ...verTorneo({ parejasConfirmadas: 8 }),
    ...rutas,
    'POST /publico/torneos/ABC/parejas': () => json(201, { ...pareja, listaDeEspera: true }),
  });
  abrir('/t/ABC/inscripcion');
  await parejaCompleta();
  expect(screen.getByText(/queda en lista de espera/)).toBeInTheDocument();
  fireEvent.click(inscribirse());
  expect(await screen.findByText('Quedaron en lista de espera:')).toBeInTheDocument();
});

it('la portada con el cupo completo avisa que se puede anotar en lista de espera', async () => {
  api(verTorneo({ parejasConfirmadas: 8 }));
  abrir('/t/ABC');
  expect(await screen.findByText(/quedan en lista de espera/)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Inscribirse' })).toBeInTheDocument();
});

it('DNI_EN_LISTADO queda en el jugador y ofrece seguir con "Ya jugué"', async () => {
  api({
    ...verTorneo(),
    ...rutas,
    'POST /publico/torneos/ABC/parejas': () =>
      errorApi(409, 'DNI_EN_LISTADO', 'Ese DNI ya está.', [
        { field: 'jugadores.1.dni', message: 'Ese DNI ya está en el listado.' },
      ] as never),
  });
  abrir('/t/ABC/inscripcion');
  await parejaCompleta();
  fireEvent.click(inscribirse());
  expect(await within(jugador(2)).findByText('Ese DNI ya está en el listado.')).toBeInTheDocument();
  expect(within(jugador(1)).queryByRole('alert')).toBeNull();
  fireEvent.click(within(jugador(2)).getByRole('button', { name: 'Seguir con Ya jugué' }));
  expect(within(jugador(2)).getByLabelText('DNI')).toHaveValue('27111222');
  expect(within(jugador(2)).queryByRole('alert')).toBeNull();
});

it('JUGADOR_YA_INSCRIPTO en jugadores.0 y NO_CUMPLE_REGLAS en jugadores se muestran donde corresponde', async () => {
  const falla = vi.fn();
  falla.mockReturnValueOnce(
    errorApi(409, 'JUGADOR_YA_INSCRIPTO', 'Ya está.', [
      { field: 'jugadores.0', message: 'Martín R. ya está en otra pareja de este torneo.' },
    ] as never),
  );
  falla.mockReturnValueOnce(
    errorApi(409, 'NO_CUMPLE_REGLAS', 'La suma de categorías supera el máximo.', [
      { field: 'jugadores', message: 'La suma de categorías supera el máximo.' },
    ] as never),
  );
  api({ ...verTorneo(), ...rutas, 'POST /publico/torneos/ABC/parejas': falla });
  abrir('/t/ABC/inscripcion');
  await parejaCompleta();
  fireEvent.click(inscribirse());
  expect(
    await within(jugador(1)).findByText('Martín R. ya está en otra pareja de este torneo.'),
  ).toBeInTheDocument();
  fireEvent.click(within(jugador(1)).getByRole('button', { name: /Cambiar/ }));
  await yaJugue(1, '40999999', 'Lucía G.');
  fireEvent.click(inscribirse());
  expect(await screen.findByText('La suma de categorías supera el máximo.')).toBeInTheDocument();
  expect(within(jugador(1)).queryByRole('alert')).toBeNull();
  expect(within(jugador(2)).queryByRole('alert')).toBeNull();
});

it('"Cambiar" en un jugador nuevo vuelve al formulario con todo lo que había escrito', async () => {
  api({ ...verTorneo(), ...rutas });
  abrir('/t/ABC/inscripcion');
  await parejaCompleta();
  fireEvent.click(within(jugador(2)).getByRole('button', { name: /Cambiar/ }));
  const ver = (etiqueta: string) => within(jugador(2)).getByLabelText(etiqueta);
  expect(ver('Nombre')).toHaveValue('Ana');
  expect(ver('Apellido')).toHaveValue('Pérez');
  expect(ver('DNI')).toHaveValue('27111222');
  expect(ver('Sexo')).toHaveValue('FEMENINO');
  expect(ver('Categoría')).toHaveValue('6');
  expect(ver('Teléfono')).toHaveValue('1155550000');
  expect(inscribirse()).toBeDisabled();
});

it('un error de campo de la API reabre el formulario del jugador nuevo con sus datos y el mensaje en ese campo', async () => {
  api({
    ...verTorneo(),
    ...rutas,
    'POST /publico/torneos/ABC/parejas': () =>
      errorApi(422, 'VALIDACION', 'Datos inválidos.', [
        { field: 'jugadores.1.telefono', message: 'Ese teléfono no es válido.' },
      ] as never),
  });
  abrir('/t/ABC/inscripcion');
  await parejaCompleta();
  fireEvent.click(inscribirse());
  const telefono = await within(jugador(2)).findByLabelText('Teléfono');
  expect(await within(jugador(2)).findByText('Ese teléfono no es válido.')).toBeInTheDocument();
  expect(telefono).toHaveAttribute('aria-invalid', 'true');
  await waitFor(() => expect(telefono).toHaveFocus());
  expect(within(jugador(2)).getByLabelText('Nombre')).toHaveValue('Ana');
  expect(within(jugador(2)).getByLabelText('DNI')).toHaveValue('27111222');
  expect(within(jugador(2)).getByLabelText('Categoría')).toHaveValue('6');
  expect(within(jugador(2)).getByLabelText('Nombre')).not.toHaveAttribute('aria-invalid');
  // El aviso no se duplica arriba y el botón espera a que vuelvan a guardar.
  expect(screen.getAllByText('Ese teléfono no es válido.')).toHaveLength(1);
  expect(inscribirse()).toBeDisabled();
  fireEvent.click(within(jugador(2)).getByRole('button', { name: 'Guardar mis datos' }));
  await waitFor(() => expect(inscribirse()).toBeEnabled());
});

it('ante demasiados intentos (429) pide esperar', async () => {
  api({
    ...verTorneo(),
    'POST /publico/torneos/ABC/buscar-jugador': () =>
      errorApi(429, 'DEMASIADAS_PETICIONES', 'Rate limit.'),
  });
  abrir('/t/ABC/inscripcion');
  await screen.findByRole('heading', { name: 'Inscripción' });
  campo(1, 'DNI', '30123456');
  fireEvent.click(within(jugador(1)).getByRole('button', { name: 'Buscar' }));
  expect(await screen.findByText(/demasiados intentos seguidos/)).toBeInTheDocument();
});

// ---- P-12: fixture en la portada y página del circuito ----

const uuid = (n: number) => `6f1c1b0e-0000-4000-8000-${String(n).padStart(12, '0')}`;
const parejaDe = (n: number) => ({
  id: uuid(n),
  jugadores: [
    { nombre: 'A', apellido: `Uno${n}` },
    { nombre: 'B', apellido: `Dos${n}` },
  ],
});
const partidoBase = {
  zona: null,
  ronda: null,
  pareja1: null,
  pareja2: null,
  origen1: null,
  origen2: null,
  complejo: null,
  cancha: null,
  canchaId: null,
  inicio: null,
  resultado: null,
  ganador: null,
  sets: [],
};
const fixtureBase = { avisos: [], desactualizado: false, torneosAfectados: [], canchas: [] };

it('la portada con fixture muestra zonas, posiciones, horarios, resultados y llave', async () => {
  const fixture = {
    ...fixtureBase,
    zonas: [
      {
        letra: 'A',
        posiciones: [1, 2].map((n) => ({
          puesto: n,
          pareja: parejaDe(n),
          puntos: 3 - n,
          diferenciaSets: 0,
          diferenciaGames: 0,
          gamesAFavor: 0,
          clasifica: null,
        })),
      },
    ],
    partidos: [
      {
        ...partidoBase,
        id: uuid(100),
        numero: 1,
        zona: 'A',
        pareja1: parejaDe(1),
        pareja2: parejaDe(2),
        complejo: 'Padel Norte',
        cancha: 'Cancha 1',
        inicio: '2099-01-10T19:00:00-03:00',
        resultado: 'WO',
        ganador: 1,
        sets: [
          { games1: 6, games2: 0 },
          { games1: 6, games2: 0 },
        ],
      },
      {
        ...partidoBase,
        id: uuid(101),
        numero: 2,
        ronda: 'FINAL',
        origen1: '1ro de la zona A',
        origen2: 'Ganador del partido 1',
        complejo: 'Padel Norte',
        cancha: 'Cancha 2',
        inicio: '2099-01-11T20:00:00-03:00',
      },
    ],
  };
  api(verTorneo({ estado: 'EN_JUEGO', fixture } as never));
  abrir('/t/ABC');
  expect(await screen.findByRole('heading', { name: 'Zona A' })).toBeInTheDocument();
  expect(screen.getAllByText('Uno1 y Dos1').length).toBeGreaterThan(0);
  // Los partidos de la zona vienen plegados; la tabla de posiciones, a la vista.
  const resumen = screen.getByText('Partidos de la zona A').closest('summary')!;
  const plegable = resumen.closest('details')!;
  expect(plegable).not.toHaveAttribute('open');
  expect(within(resumen).getByText('1 partido')).toBeInTheDocument();
  expect(screen.getByRole('table', { name: 'Posiciones de la zona A' })).toBeVisible();
  expect(screen.getByText('6-0 6-0 (W.O.)')).not.toBeVisible();
  fireEvent.click(resumen);
  expect(plegable).toHaveAttribute('open');
  expect(screen.getByText('6-0 6-0 (W.O.)')).toBeInTheDocument();
  expect(screen.getByText('10/01/2099 19:00 · Cancha 1, Padel Norte')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Final' })).toBeInTheDocument();
  expect(screen.getByText('1ro de la zona A')).toBeInTheDocument();
  // El partido sin jugar muestra la hora grande y la cancha en el marcador.
  expect(screen.getByText('20:00')).toBeInTheDocument();
  expect(screen.getByText('Cancha 2')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /del circuito/ })).toHaveAttribute('href', '/c/apertura');
});

it('la portada sin fixture no muestra zonas ni llave, pero sí el link al circuito', async () => {
  api(verTorneo());
  abrir('/t/ABC');
  await screen.findByRole('heading', { name: 'Copa Verano' });
  expect(screen.queryByText('Zonas y llave')).toBeNull();
  expect(screen.getByRole('link', { name: /del circuito/ })).toHaveAttribute('href', '/c/apertura');
});

it('una llave de 32 parejas muestra los 31 partidos agrupados por ronda', async () => {
  const rondas = [
    ['DIECISEISAVOS', 16],
    ['OCTAVOS', 8],
    ['CUARTOS', 4],
    ['SEMIFINAL', 2],
    ['FINAL', 1],
  ] as const;
  let numero = 0;
  const partidos = rondas.flatMap(([ronda, cantidad]) =>
    Array.from({ length: cantidad }, () => {
      numero += 1;
      return {
        ...partidoBase,
        id: uuid(numero),
        numero,
        ronda,
        origen1: `A${numero}`,
        origen2: `B${numero}`,
      };
    }),
  );
  api(verTorneo({ estado: 'EN_JUEGO', fixture: { ...fixtureBase, zonas: [], partidos } } as never));
  abrir('/t/ABC');
  for (const [nombre, cantidad] of [
    ['Dieciseisavos', 16],
    ['Octavos', 8],
    ['Cuartos', 4],
    ['Semifinal', 2],
    ['Final', 1],
  ] as const) {
    const bloque = (await screen.findByRole('heading', { name: nombre })).closest('section')!;
    expect(within(bloque).getAllByText(/^Partido \d+$/)).toHaveLength(cantidad);
  }
  expect(screen.getAllByText(/^Partido \d+$/)).toHaveLength(31);
});

const circuito = {
  nombre: 'Apertura',
  tipo: 'FEMENINO',
  tipoCategoria: 'PURA',
  valorCategoria: 7,
  aniosRanking: [2026, 2027],
  torneos: [
    { codigo: 'ABC', nombre: 'Copa Verano', tipo: 'FEMENINO', estado: 'EN_JUEGO' },
    { codigo: 'DEF', nombre: 'Copa Otoño', tipo: 'FEMENINO', estado: 'FINALIZADO' },
  ],
};
const fila = (puesto: number, apellido: string, cambio: unknown = null) => ({
  jugadorId: `6f1c1b0e-0000-4000-8000-${String(puesto * 100 + apellido.length).padStart(12, '0')}`,
  puesto,
  nombre: 'Ana',
  apellido,
  puntos: 100 - puesto,
  titulos: 1,
  finales: 2,
  cambio,
});
const ranking = (anio: number, filas: ReturnType<typeof fila>[]) => ({
  anio,
  anios: [2027, 2026],
  filas,
});

it('el circuito muestra torneos con link, el tipo en el encabezado y el ranking del año en curso', async () => {
  const perez = fila(1, 'Pérez');
  const simulado = api({
    'GET /publico/circuitos/apertura': () => json(200, circuito),
    'GET /publico/circuitos/apertura/ranking': () =>
      json(200, ranking(2027, [perez, fila(1, 'Gómez'), fila(3, 'López'), fila(4, 'Sosa')])),
  });
  abrir('/c/apertura');
  expect(await screen.findByRole('heading', { name: 'Apertura' })).toBeInTheDocument();
  expect(screen.getByText('Femenino · Pura 7ma')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Copa Verano/ })).toHaveAttribute('href', '/t/ABC');
  const otono = within(screen.getByRole('link', { name: /Copa Otoño/ }));
  expect(otono.getByText('Finalizado')).toBeInTheDocument();
  // Ya no hay selector de tipo: el circuito es de un solo tipo.
  expect(screen.queryByLabelText('Tipo')).not.toBeInTheDocument();
  expect(await screen.findByRole('button', { name: /Ana Pérez/ })).toBeInTheDocument();
  // Los tres primeros van en el podio (los empatados comparten el puesto 1); el resto, en la tabla.
  const podio = screen.getByRole('list', { name: 'Podio Apertura 2027' });
  const puestos = within(podio)
    .getAllByRole('listitem')
    .map((li) => li.firstChild?.textContent);
  expect(puestos).toEqual(['1', '1', '3']);
  expect(within(screen.getByRole('table')).getByText('Ana Sosa')).toBeInTheDocument();
  expect(simulado).toHaveBeenCalledTimes(2);
});

it('cambiar el año vuelve a pedir el ranking con ese año', async () => {
  const simulado = api({
    'GET /publico/circuitos/apertura': () => json(200, circuito),
    'GET /publico/circuitos/apertura/ranking': () => json(200, ranking(2027, [])),
    'GET /publico/circuitos/apertura/ranking?anio=2026': () =>
      json(200, ranking(2026, [fila(1, 'Sosa')])),
  });
  abrir('/c/apertura');
  expect(await screen.findByText('Todavía no hay puntos en este ranking.')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Año'), { target: { value: '2026' } });
  expect(await screen.findByRole('button', { name: /Ana Sosa/ })).toBeInTheDocument();
  const pedidos = simulado.mock.calls.map(([url]) => url.replace('/api/v1', ''));
  expect(pedidos).toContain('/publico/circuitos/apertura/ranking?anio=2026');
});

it('un circuito que no existe lo dice claro', async () => {
  api({ 'GET /publico/circuitos/nada': () => errorApi(404, 'NO_ENCONTRADO', 'No existe.') });
  abrir('/c/nada');
  expect(await screen.findByText('No encontramos este circuito')).toBeInTheDocument();
});

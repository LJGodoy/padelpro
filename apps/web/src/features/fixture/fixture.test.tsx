import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { fijarSesion } from '../../api/cliente';
import { errorApi, json, sesionPrueba, simularApi } from '../../pruebas-http';

// jsdom no implementa showModal ni close: se imitan con el atributo open y el evento close.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
});
beforeEach(() => fijarSesion(null));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const id = (n: number) => `6f1c1b0e-0000-4000-8000-${String(n).padStart(12, '0')}`;
const torneo = {
  id: id(40),
  circuitoId: id(10),
  complejoId: id(20),
  nombre: 'Copa Verano',
  tipo: 'MASCULINO',
  estado: 'INSCRIPCION_CERRADA',
  cupoParejas: 3,
  parejasConfirmadas: 3,
  inscripcionCierraEn: '2099-01-05T18:00:00-03:00',
  codigoPublico: 'abc123',
  bannerId: null,
  jornadas: [{ inicio: '2099-01-10T19:00:00-03:00', fin: '2099-01-10T21:00:00-03:00' }],
  canchaIds: [id(30)],
  avisos: [],
};
const pareja = (n: number, a: string, b: string) => ({
  id: id(50 + n),
  jugadores: [
    { nombre: `N${n}`, apellido: a },
    { nombre: `M${n}`, apellido: b },
  ],
});
const [p1, p2, p3] = [
  pareja(1, 'Ruiz', 'Peralta'),
  pareja(2, 'Sosa', 'Medina'),
  pareja(3, 'Vera', 'Luna'),
];
const posicion = (puesto: number, p: ReturnType<typeof pareja>) => ({
  puesto,
  pareja: p,
  puntos: 0,
  diferenciaSets: 0,
  diferenciaGames: 0,
  gamesAFavor: 0,
  clasifica: null,
});
const partido = (n: number, extra: object) => ({
  id: id(60 + n),
  numero: n,
  zona: 'A',
  ronda: null,
  pareja1: null,
  pareja2: null,
  origen1: null,
  origen2: null,
  complejo: 'Club Norte',
  cancha: 'Cancha 1',
  canchaId: id(30),
  inicio: '2099-01-10T19:00:00-03:00',
  resultado: null,
  ganador: null,
  sets: [],
  ...extra,
});
const fixture = {
  zonas: [{ letra: 'A', posiciones: [posicion(1, p1), posicion(2, p2), posicion(3, p3)] }],
  partidos: [
    partido(1, { pareja1: p1, pareja2: p2 }),
    partido(2, { zona: null, ronda: 'FINAL', origen1: '1ro A', origen2: 'Ganador del partido 1' }),
  ],
  avisos: [],
  desactualizado: false,
  torneosAfectados: [{ id: id(41), nombre: 'Copa Otoño' }],
  canchas: [
    { id: id(30), nombre: 'Cancha 1', complejo: 'Club Norte' },
    { id: id(31), nombre: 'Cancha 2', complejo: 'Club Norte' },
  ],
};
const sinFixture = { ...fixture, zonas: [], partidos: [], torneosAfectados: [] };
const base = {
  'POST /auth/refresh': () => json(200, sesionPrueba),
  [`GET /torneos/${torneo.id}`]: () => json(200, torneo),
  [`GET /torneos/${torneo.id}/fixture`]: () => json(200, fixture),
};
const abrir = () =>
  render(
    <MemoryRouter initialEntries={[`/torneos/${torneo.id}/fixture`]}>
      <App />
    </MemoryRouter>,
  );
const dialogo = () => document.querySelector<HTMLElement>('dialog[open]')!;

it('muestra zonas, posiciones, partidos con cancha y hora, y la llave con sus lugares', async () => {
  simularApi(base);
  abrir();
  await screen.findByRole('heading', { name: 'Zona A' });
  expect(screen.getAllByText('Ruiz y Peralta').length).toBeGreaterThan(0);
  expect(screen.getAllByText('10/01/2099 19:00 · Cancha 1, Club Norte')).toHaveLength(2);
  expect(screen.getByText('1ro A')).toBeTruthy();
  expect(screen.getByText('Ganador del partido 1')).toBeTruthy();
  expect(screen.getByText('Partido 2 · Final')).toBeTruthy();
});

it('arma el fixture tras confirmar', async () => {
  let armado = false;
  const f = simularApi({
    ...base,
    [`GET /torneos/${torneo.id}/fixture`]: () => json(200, armado ? fixture : sinFixture),
    [`POST /torneos/${torneo.id}/fixture`]: () => {
      armado = true;
      return json(201, fixture);
    },
  });
  abrir();
  await screen.findByText('Todavía no hay fixture armado.');
  fireEvent.click(screen.getByRole('button', { name: 'Armar fixture' }));
  fireEvent.click(within(dialogo()).getByRole('button', { name: 'Armar fixture' }));
  await screen.findByRole('heading', { name: 'Zona A' });
  expect(f).toHaveBeenCalledWith(
    '/api/v1/torneos/' + torneo.id + '/fixture',
    expect.objectContaining({ method: 'POST' }),
  );
  expect(screen.getByRole('button', { name: 'Volver a armar' })).toBeTruthy();
});

it('con FALTAN_PAREJAS muestra el mensaje y el detalle', async () => {
  simularApi({
    ...base,
    [`POST /torneos/${torneo.id}/fixture`]: () =>
      errorApi(409, 'FALTAN_PAREJAS', 'Hay menos de 3 parejas confirmadas.', [
        { field: 'torneoId', message: 'Falta en Copa Verano.' },
      ] as never),
  });
  abrir();
  await screen.findByRole('heading', { name: 'Zona A' });
  fireEvent.click(screen.getByRole('button', { name: 'Volver a armar' }));
  // Antes de confirmar se nombran los torneos a los que les cambian los horarios.
  expect(within(dialogo()).getByText('Copa Otoño')).toBeTruthy();
  fireEvent.click(within(dialogo()).getByRole('button', { name: 'Volver a armar' }));
  await within(dialogo()).findByText('Hay menos de 3 parejas confirmadas.');
  expect(within(dialogo()).getByText('Falta en Copa Verano.')).toBeTruthy();
});

it('intercambia dos parejas de zona', async () => {
  const f = simularApi({
    ...base,
    [`POST /torneos/${torneo.id}/fixture/intercambio`]: () => json(200, fixture),
  });
  abrir();
  await screen.findByRole('heading', { name: 'Zona A' });
  const intercambiar = screen.getByRole('button', { name: 'Intercambiar' });
  expect((intercambiar as HTMLButtonElement).disabled).toBe(true);
  fireEvent.change(screen.getByLabelText('Pareja A'), { target: { value: p1.id } });
  fireEvent.change(screen.getByLabelText('Pareja B'), { target: { value: p3.id } });
  fireEvent.click(intercambiar);
  fireEvent.click(within(dialogo()).getByRole('button', { name: 'Intercambiar' }));
  await waitFor(() =>
    expect(f).toHaveBeenCalledWith(
      '/api/v1/torneos/' + torneo.id + '/fixture/intercambio',
      expect.objectContaining({ body: JSON.stringify({ pareja1Id: p1.id, pareja2Id: p3.id }) }),
    ),
  );
});

it('mueve un partido y muestra el aviso de superposición', async () => {
  const f = simularApi({
    ...base,
    [`PATCH /partidos/${id(61)}`]: () =>
      json(200, {
        partido: fixture.partidos[0],
        avisos: [{ codigo: 'PARTIDOS_SUPERPUESTOS', mensaje: 'Se superpone con otro partido.' }],
      }),
  });
  abrir();
  await screen.findByRole('heading', { name: 'Zona A' });
  fireEvent.click(screen.getByRole('button', { name: 'Mover el partido 1' }));
  const cancha = within(dialogo()).getByLabelText('Cancha');
  expect(within(cancha).getByText('Club Norte · Cancha 2')).toBeTruthy();
  fireEvent.change(cancha, { target: { value: id(31) } });
  fireEvent.change(within(dialogo()).getByLabelText('Día y hora'), {
    target: { value: '2099-01-10T20:30' },
  });
  fireEvent.click(within(dialogo()).getByRole('button', { name: 'Guardar' }));
  await screen.findByText('Se superpone con otro partido.');
  expect(f).toHaveBeenCalledWith(
    `/api/v1/partidos/${id(61)}`,
    expect.objectContaining({
      body: JSON.stringify({ canchaId: id(31), inicio: '2099-01-10T20:30:00-03:00' }),
    }),
  );
});

it('inicia el torneo tras confirmar', async () => {
  const f = simularApi({
    ...base,
    [`POST /torneos/${torneo.id}/iniciar`]: () => json(200, { ...torneo, estado: 'EN_JUEGO' }),
  });
  abrir();
  await screen.findByRole('heading', { name: 'Zona A' });
  fireEvent.click(screen.getByRole('button', { name: 'Iniciar torneo' }));
  fireEvent.click(within(dialogo()).getByRole('button', { name: 'Iniciar torneo' }));
  await screen.findByText('En juego');
  expect(f).toHaveBeenCalledWith(
    `/api/v1/torneos/${torneo.id}/iniciar`,
    expect.objectContaining({ method: 'POST' }),
  );
  // En juego: no se cambian parejas de zona ni se vuelve a armar.
  expect((screen.getByRole('button', { name: 'Intercambiar' }) as HTMLButtonElement).disabled).toBe(
    true,
  );
  expect(screen.queryByRole('button', { name: 'Volver a armar' })).toBeNull();
});

it('con el fixture desactualizado avisa y no deja iniciar', async () => {
  simularApi({
    ...base,
    [`GET /torneos/${torneo.id}/fixture`]: () => json(200, { ...fixture, desactualizado: true }),
  });
  abrir();
  await screen.findByText(/Volvé a armar el fixture antes de iniciar/);
  expect(
    (screen.getByRole('button', { name: 'Iniciar torneo' }) as HTMLButtonElement).disabled,
  ).toBe(true);
});

// --- P-11: resultados y cierre ---
const enJuego = { ...torneo, estado: 'EN_JUEGO' };
const jugando = {
  [`GET /torneos/${torneo.id}`]: () => json(200, enJuego),
};
const ponerSet = (n: number, g1: string, g2: string) => {
  const d = within(dialogo());
  fireEvent.change(d.getByLabelText(`Set ${n}, games de Ruiz y Peralta`), {
    target: { value: g1 },
  });
  fireEvent.change(d.getByLabelText(`Set ${n}, games de Sosa y Medina`), { target: { value: g2 } });
};
const abrirResultado = async () => {
  abrir();
  fireEvent.click(await screen.findByRole('button', { name: 'Cargar resultado del partido 1' }));
};
const guardarResultado = () =>
  fireEvent.click(within(dialogo()).getByRole('button', { name: 'Guardar resultado' }));
const conResultado = (extra: object) => ({
  ...fixture,
  partidos: [{ ...fixture.partidos[0], ...extra }, fixture.partidos[1]],
});

it('solo ofrece cargar resultados con el torneo en juego y con las dos parejas conocidas', async () => {
  simularApi(base);
  abrir();
  await screen.findByRole('heading', { name: 'Zona A' });
  expect(screen.queryByRole('button', { name: /Cargar resultado/ })).toBeNull();
});

it('carga un resultado normal, lo muestra y manda los sets', async () => {
  const f = simularApi({
    ...base,
    ...jugando,
    [`PUT /partidos/${id(61)}/resultado`]: () =>
      json(
        200,
        conResultado({
          resultado: 'NORMAL',
          ganador: 1,
          sets: [
            { games1: 6, games2: 4 },
            { games1: 6, games2: 2 },
          ],
        }),
      ),
  });
  await abrirResultado();
  ponerSet(1, '6', '4');
  ponerSet(2, '6', '2');
  // Ganó 2-0: no hay tercer set.
  expect(within(dialogo()).queryByLabelText(/Set 3/)).toBeNull();
  guardarResultado();
  await screen.findByText('6-4 6-2');
  expect(f).toHaveBeenCalledWith(
    `/api/v1/partidos/${id(61)}/resultado`,
    expect.objectContaining({
      method: 'PUT',
      body: JSON.stringify({
        tipo: 'NORMAL',
        sets: [
          { games1: 6, games2: 4 },
          { games1: 6, games2: 2 },
        ],
      }),
    }),
  );
  expect(screen.getByRole('button', { name: 'Corregir el partido 1' })).toBeTruthy();
});

it('con un set a 1 pide el tercero y valida los sets sin llamar a la API', async () => {
  const f = simularApi({ ...base, ...jugando });
  await abrirResultado();
  ponerSet(1, '6', '5');
  ponerSet(2, '6', '2');
  guardarResultado();
  await within(dialogo()).findByText(/Set 1: no es un resultado válido/);
  ponerSet(1, '6', '4');
  ponerSet(2, '4', '6');
  within(dialogo()).getByLabelText('Set 3, games de Ruiz y Peralta');
  guardarResultado();
  await within(dialogo()).findByText(/Falta el set 3/);
  ponerSet(3, '7', '6');
  expect(within(dialogo()).queryByText(/Falta el set 3/)).toBeNull();
  expect(f.mock.calls.filter(([, i]) => i?.method === 'PUT')).toHaveLength(0);
});

it('carga un W.O. con la pareja que no se presentó', async () => {
  const f = simularApi({
    ...base,
    ...jugando,
    [`PUT /partidos/${id(61)}/resultado`]: () =>
      json(
        200,
        conResultado({
          resultado: 'WO',
          ganador: 1,
          sets: [
            { games1: 6, games2: 0 },
            { games1: 6, games2: 0 },
          ],
        }),
      ),
  });
  await abrirResultado();
  fireEvent.click(within(dialogo()).getByLabelText('W.O.'));
  guardarResultado();
  await within(dialogo()).findByText('Elegí qué pareja no se presentó.');
  fireEvent.click(within(dialogo()).getByLabelText('Sosa y Medina'));
  guardarResultado();
  await screen.findByText('6-0 6-0 (W.O.)');
  expect(f).toHaveBeenCalledWith(
    `/api/v1/partidos/${id(61)}/resultado`,
    expect.objectContaining({ body: JSON.stringify({ tipo: 'WO', ganador: 1 }) }),
  );
});

it('carga un abandono con los sets jugados y el que estaba en juego', async () => {
  const f = simularApi({
    ...base,
    ...jugando,
    [`PUT /partidos/${id(61)}/resultado`]: () => json(200, fixture),
  });
  await abrirResultado();
  fireEvent.click(within(dialogo()).getByLabelText('Abandono'));
  ponerSet(1, '6', '4');
  ponerSet(2, '2', '3');
  fireEvent.click(within(dialogo()).getByLabelText('Ruiz y Peralta'));
  guardarResultado();
  await waitFor(() =>
    expect(f).toHaveBeenCalledWith(
      `/api/v1/partidos/${id(61)}/resultado`,
      expect.objectContaining({
        body: JSON.stringify({
          tipo: 'ABANDONO',
          ganador: 2,
          sets: [
            { games1: 6, games2: 4 },
            { games1: 2, games2: 3 },
          ],
        }),
      }),
    ),
  );
});

it('con RESULTADOS_AFECTADOS lista lo que se borra y repite con la confirmación', async () => {
  let intentos = 0;
  const f = simularApi({
    ...base,
    ...jugando,
    [`PUT /partidos/${id(61)}/resultado`]: () =>
      ++intentos === 1
        ? errorApi(409, 'RESULTADOS_AFECTADOS', 'Se borrarían resultados.', [
            { field: 'partidos', message: 'Partido 2: Final' },
          ] as never)
        : json(200, fixture),
  });
  await abrirResultado();
  ponerSet(1, '6', '4');
  ponerSet(2, '6', '2');
  guardarResultado();
  await within(dialogo()).findByText('Partido 2: Final');
  fireEvent.click(within(dialogo()).getByRole('button', { name: 'Borrar y guardar' }));
  await waitFor(() => expect(document.querySelector('dialog[open]')).toBeNull());
  const cuerpos = f.mock.calls
    .filter(([, i]) => i?.method === 'PUT')
    .map(([, i]) => JSON.parse(String(i?.body)));
  expect(cuerpos).toHaveLength(2);
  expect(cuerpos[0].confirmarBorrado).toBeUndefined();
  expect(cuerpos[1].confirmarBorrado).toBe(true);
});

it('muestra los avisos de superposición que devuelve el resultado', async () => {
  simularApi({
    ...base,
    ...jugando,
    [`PUT /partidos/${id(61)}/resultado`]: () =>
      json(200, {
        ...fixture,
        avisos: [{ codigo: 'PARTIDOS_SUPERPUESTOS', mensaje: 'Vera juega dos partidos a la vez.' }],
      }),
  });
  await abrirResultado();
  ponerSet(1, '6', '4');
  ponerSet(2, '6', '2');
  guardarResultado();
  await screen.findByText('Vera juega dos partidos a la vez.');
});

it('finaliza el torneo tras confirmar y después no deja corregir', async () => {
  const f = simularApi({
    ...base,
    [`GET /torneos/${torneo.id}`]: () => json(200, enJuego),
    [`POST /torneos/${torneo.id}/finalizar`]: () => json(200, { ...torneo, estado: 'FINALIZADO' }),
  });
  abrir();
  await screen.findByRole('button', { name: 'Cargar resultado del partido 1' });
  fireEvent.click(screen.getByRole('button', { name: 'Finalizar torneo' }));
  fireEvent.click(within(dialogo()).getByRole('button', { name: 'Finalizar torneo' }));
  await screen.findByText('Este torneo ya no admite cambios.');
  expect(f).toHaveBeenCalledWith(
    `/api/v1/torneos/${torneo.id}/finalizar`,
    expect.objectContaining({ method: 'POST' }),
  );
  expect(screen.queryByRole('button', { name: /resultado|Corregir/ })).toBeNull();
});

it('al finalizar con resultados faltantes muestra el error', async () => {
  simularApi({
    ...base,
    ...jugando,
    [`POST /torneos/${torneo.id}/finalizar`]: () =>
      errorApi(409, 'ESTADO_INVALIDO', 'Faltan cargar resultados.'),
  });
  abrir();
  await screen.findByRole('button', { name: 'Finalizar torneo' });
  fireEvent.click(screen.getByRole('button', { name: 'Finalizar torneo' }));
  fireEvent.click(within(dialogo()).getByRole('button', { name: 'Finalizar torneo' }));
  await within(dialogo()).findByText('Faltan cargar resultados.');
});

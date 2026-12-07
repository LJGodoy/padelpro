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
  estado: 'INSCRIPCION_ABIERTA',
  cupoParejas: 3,
  parejasConfirmadas: 1,
  inscripcionCierraEn: '2099-01-05T18:00:00-03:00',
  codigoPublico: 'abc123',
  bannerId: null,
  jornadas: [{ inicio: '2099-01-10T19:00:00-03:00', fin: '2099-01-10T21:00:00-03:00' }],
  canchaIds: [id(30)],
  avisos: [],
};
const jugador = (n: number, nombre: string, apellido: string) => ({
  jugador: {
    id: id(n),
    nombre,
    apellido,
    dni: '30111222',
    sexo: 'MASCULINO',
    categoria: 6,
    telefono: `11 5550-010${n}`,
  },
  pago: n === 1,
});
const pareja = (n: number, estado: string, a: string, b: string) => ({
  id: id(50 + n),
  estado,
  origen: 'LINK',
  inscriptaEn: `2099-01-0${n}T10:00:00-03:00`,
  jugadores: [jugador(n * 2 - 1, `N${n}a`, a), jugador(n * 2, `N${n}b`, b)],
});
const parejas = [
  pareja(1, 'CONFIRMADA', 'Ruiz', 'Peralta'),
  pareja(2, 'ANOTADA', 'Sosa', 'Medina'),
  pareja(3, 'ANOTADA', 'Vera', 'Luna'),
];
const base = {
  'POST /auth/refresh': () => json(200, sesionPrueba),
  [`GET /torneos/${torneo.id}`]: () => json(200, torneo),
  [`GET /torneos/${torneo.id}/parejas`]: () => json(200, parejas),
};
const abrir = () =>
  render(
    <MemoryRouter initialEntries={[`/torneos/${torneo.id}/inscriptos`]}>
      <App />
    </MemoryRouter>,
  );

it('lista las parejas en orden de inscripción con teléfonos y el conteo del cupo', async () => {
  simularApi(base);
  abrir();
  await screen.findByText('1. Ruiz y Peralta');
  expect(screen.getByRole('status')).toHaveTextContent('1 confirmadas de 3');
  expect(screen.getAllByText(/^\d\. /).map((f) => f.textContent)).toEqual([
    '1. Ruiz y Peralta',
    '2. Sosa y Medina',
    '3. Vera y Luna',
  ]);
  expect(screen.getByRole('link', { name: '11 5550-0101' })).toHaveAttribute(
    'href',
    'tel:11 5550-0101',
  );
  expect(screen.getAllByText('Pagó')).toHaveLength(1);
  expect(screen.getAllByText('Falta pagar')).toHaveLength(5);
});

it('confirma una pareja con un toque y actualiza el conteo', async () => {
  const api = simularApi({
    ...base,
    [`PUT /parejas/${parejas[1]!.id}/confirmacion`]: () =>
      json(200, { ...parejas[1], estado: 'CONFIRMADA' }),
  });
  abrir();
  fireEvent.click(await screen.findByRole('button', { name: 'Confirmar a Sosa y Medina' }));
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('2 confirmadas de 3'));
  const put = api.mock.calls.find(([, init]) => init?.method === 'PUT')!;
  expect(JSON.parse(put[1]!.body as string)).toEqual({ confirmada: true });
  expect(screen.getByRole('button', { name: 'Desmarcar a Sosa y Medina' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

it('con CUPO_COMPLETO muestra el mensaje junto a esa pareja y no la confirma', async () => {
  simularApi({
    ...base,
    [`PUT /parejas/${parejas[2]!.id}/confirmacion`]: () =>
      errorApi(409, 'CUPO_COMPLETO', 'El torneo ya tiene todas sus parejas confirmadas.'),
  });
  abrir();
  fireEvent.click(await screen.findByRole('button', { name: 'Confirmar a Vera y Luna' }));
  const alerta = await screen.findByRole('alert');
  expect(alerta).toHaveTextContent('El torneo ya tiene todas sus parejas confirmadas.');
  expect(within(alerta.closest('li')!).getByText('3. Vera y Luna')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Confirmar a Vera y Luna' })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
});

it('cierra la inscripción tras confirmar y deja de ofrecer la acción', async () => {
  const api = simularApi({
    ...base,
    [`POST /torneos/${torneo.id}/cerrar-inscripcion`]: () =>
      json(200, { ...torneo, estado: 'INSCRIPCION_CERRADA' }),
  });
  abrir();
  fireEvent.click(await screen.findByRole('button', { name: 'Cerrar inscripción' }));
  expect(await screen.findByText('¿Cerrar la inscripción?')).toBeInTheDocument();
  expect(api.mock.calls.some(([u]) => u.endsWith('/cerrar-inscripcion'))).toBe(false);
  const dialogo = screen.getByRole('dialog', { name: '¿Cerrar la inscripción?', hidden: true });
  fireEvent.click(
    within(dialogo).getByRole('button', { name: 'Cerrar inscripción', hidden: true }),
  );
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: 'Cerrar inscripción', hidden: true })).toBeNull(),
  );
  expect(
    api.mock.calls.some(([u, i]) => i?.method === 'POST' && u.endsWith('/cerrar-inscripcion')),
  ).toBe(true);
});

const escribir = (etiqueta: string, valor: string, i = 0) =>
  fireEvent.change(screen.getAllByLabelText(etiqueta)[i]!, { target: { value: valor } });
const hubo = (api: ReturnType<typeof simularApi>, metodo: string, fin: string) =>
  api.mock.calls.find(([u, i]) => i?.method === metodo && u.endsWith(fin));
const cuerpoDe = (api: ReturnType<typeof simularApi>, metodo: string, fin: string) =>
  JSON.parse(hubo(api, metodo, fin)![1]!.body as string);

it('marca el pago de un jugador y muestra el cambio', async () => {
  const api = simularApi({
    ...base,
    [`PUT /parejas/${parejas[1]!.id}/jugadores/${id(3)}/pago`]: () => json(204),
  });
  abrir();
  fireEvent.click(await screen.findByRole('button', { name: 'Pago de N2a Sosa' }));
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Pago de N2a Sosa' })).toHaveTextContent('Pagó'),
  );
  expect(cuerpoDe(api, 'PUT', '/pago')).toEqual({ pago: true });
});

it('con error al marcar el pago avisa junto a ese jugador', async () => {
  simularApi({
    ...base,
    [`PUT /parejas/${parejas[1]!.id}/jugadores/${id(3)}/pago`]: () =>
      errorApi(409, 'ESTADO_INVALIDO', 'El torneo ya no admite cambios.'),
  });
  abrir();
  fireEvent.click(await screen.findByRole('button', { name: 'Pago de N2a Sosa' }));
  const alerta = await screen.findByRole('alert');
  expect(alerta).toHaveTextContent('El torneo ya no admite cambios.');
  expect(within(alerta.closest('li')!).getByText(/N2a Sosa/)).toBeInTheDocument();
});

it('da de baja una pareja solo tras confirmar y la saca de la lista', async () => {
  let quedan = parejas;
  const api = simularApi({
    ...base,
    [`GET /torneos/${torneo.id}/parejas`]: () => json(200, quedan),
    [`DELETE /parejas/${parejas[2]!.id}`]: () => {
      quedan = parejas.slice(0, 2);
      return json(204);
    },
  });
  abrir();
  fireEvent.click(await screen.findByRole('button', { name: 'Dar de baja a Vera y Luna' }));
  expect(api.mock.calls.some(([, i]) => i?.method === 'DELETE')).toBe(false);
  const dialogo = document.querySelector<HTMLElement>('dialog[open]')!;
  fireEvent.click(within(dialogo).getByRole('button', { name: 'Dar de baja', hidden: true }));
  await waitFor(() => expect(screen.queryByText('3. Vera y Luna')).toBeNull());
});

it('con error al dar de baja lo muestra en el diálogo', async () => {
  simularApi({
    ...base,
    [`DELETE /parejas/${parejas[2]!.id}`]: () =>
      errorApi(409, 'ESTADO_INVALIDO', 'El torneo ya empezó.'),
  });
  abrir();
  fireEvent.click(await screen.findByRole('button', { name: 'Dar de baja a Vera y Luna' }));
  const dialogo = document.querySelector<HTMLElement>('dialog[open]')!;
  fireEvent.click(within(dialogo).getByRole('button', { name: 'Dar de baja', hidden: true }));
  expect(await within(dialogo).findByText('El torneo ya empezó.')).toBeInTheDocument();
});

const nueva = pareja(4, 'ANOTADA', 'Gil', 'Paz');
const abrirCarga = async () => {
  fireEvent.click(await screen.findByRole('button', { name: 'Cargar pareja' }));
  escribir('DNI', '30111222', 0);
  escribir('DNI', '40222333', 1);
};

it('carga una pareja con un jugador del listado y uno nuevo, y avisa si queda anotada', async () => {
  const api = simularApi({
    ...base,
    'GET /jugadores?buscar=30111222': () =>
      json(200, { data: [jugador(7, 'Luis', 'Gil').jugador], total: 1, page: 1, pageSize: 20 }),
    'GET /jugadores?buscar=40222333': () =>
      json(200, { data: [], total: 0, page: 1, pageSize: 20 }),
    [`POST /torneos/${torneo.id}/parejas`]: () => json(201, nueva),
  });
  abrir();
  await abrirCarga();
  const buscar = screen.getAllByRole('button', { name: 'Buscar DNI' });
  fireEvent.click(buscar[0]!);
  expect(await screen.findByText('Luis Gil, 6ta')).toBeInTheDocument();
  fireEvent.click(buscar[1]!);
  await screen.findByText('No está en tus jugadores. Cargá sus datos.');
  escribir('Nombre', 'Ana');
  escribir('Apellido', 'Paz');
  escribir('Sexo', 'FEMENINO');
  escribir('Categoría', '5');
  escribir('Teléfono', '11 5555-0000');
  fireEvent.click(screen.getAllByRole('button', { name: 'Cargar pareja' }).at(-1)!);
  expect(await screen.findByText(/quedó anotada al final de la lista/)).toBeInTheDocument();
  expect(cuerpoDe(api, 'POST', '/parejas')).toEqual({
    jugadores: [
      { jugadorId: id(7) },
      {
        nombre: 'Ana',
        apellido: 'Paz',
        dni: '40222333',
        sexo: 'FEMENINO',
        categoria: 5,
        telefono: '11 5555-0000',
      },
    ],
  });
});

it('con NO_CUMPLE_REGLAS muestra el mensaje en el formulario y no cierra', async () => {
  simularApi({
    ...base,
    'GET /jugadores?buscar=30111222': () =>
      json(200, { data: [jugador(7, 'Luis', 'Gil').jugador], total: 1, page: 1, pageSize: 20 }),
    'GET /jugadores?buscar=40222333': () =>
      json(200, {
        data: [{ ...jugador(8, 'Rosa', 'Paz').jugador, dni: '40222333' }],
        total: 1,
        page: 1,
        pageSize: 20,
      }),
    [`POST /torneos/${torneo.id}/parejas`]: () =>
      errorApi(409, 'NO_CUMPLE_REGLAS', 'La pareja no cumple las reglas del torneo.'),
  });
  abrir();
  await abrirCarga();
  for (const b of screen.getAllByRole('button', { name: 'Buscar DNI' })) fireEvent.click(b);
  await screen.findByText('Rosa Paz, 6ta');
  fireEvent.click(screen.getAllByRole('button', { name: 'Cargar pareja' }).at(-1)!);
  expect(await screen.findByText('La pareja no cumple las reglas del torneo.')).toBeInTheDocument();
});

it('no envía la pareja si falta buscar un DNI', async () => {
  const api = simularApi(base);
  abrir();
  await abrirCarga();
  fireEvent.click(screen.getAllByRole('button', { name: 'Cargar pareja' }).at(-1)!);
  expect(await screen.findAllByText('Buscá el DNI para seguir.')).toHaveLength(2);
  expect(hubo(api, 'POST', '/parejas')).toBeUndefined();
});

const busquedas = {
  'GET /jugadores?buscar=30111222': () =>
    json(200, { data: [jugador(7, 'Luis', 'Gil').jugador], total: 1, page: 1, pageSize: 20 }),
  'GET /jugadores?buscar=40222333': () =>
    json(200, {
      data: [{ ...jugador(8, 'Rosa', 'Paz').jugador, dni: '40222333' }],
      total: 1,
      page: 1,
      pageSize: 20,
    }),
};
const abrirReemplazo = async () => {
  fireEvent.click(await screen.findByRole('button', { name: 'Reemplazar a Vera y Luna' }));
  escribir('DNI', '30111222', 0);
  escribir('DNI', '40222333', 1);
  for (const b of screen.getAllByRole('button', { name: 'Buscar DNI' })) fireEvent.click(b);
  await screen.findByText('Rosa Paz, 6ta');
};

it('reemplaza una pareja con dos jugadores y la lista se vuelve a leer', async () => {
  const api = simularApi({
    ...base,
    ...busquedas,
    [`POST /parejas/${parejas[2]!.id}/reemplazo`]: () => json(201, nueva),
  });
  abrir();
  await abrirReemplazo();
  fireEvent.click(screen.getByRole('button', { name: 'Reemplazar pareja' }));
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: 'Reemplazar pareja' })).toBeNull(),
  );
  expect(cuerpoDe(api, 'POST', '/reemplazo')).toEqual({
    jugadores: [{ jugadorId: id(7) }, { jugadorId: id(8) }],
  });
});

it('con NO_CUMPLE_REGLAS al reemplazar muestra el mensaje y deja el formulario', async () => {
  simularApi({
    ...base,
    ...busquedas,
    [`POST /parejas/${parejas[2]!.id}/reemplazo`]: () =>
      errorApi(409, 'NO_CUMPLE_REGLAS', 'La pareja no cumple las reglas del torneo.'),
  });
  abrir();
  await abrirReemplazo();
  fireEvent.click(screen.getByRole('button', { name: 'Reemplazar pareja' }));
  expect(await screen.findByText('La pareja no cumple las reglas del torneo.')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Reemplazar pareja' })).toBeInTheDocument();
});

it('con el torneo en juego avisa del W.O. al dar de baja y no deja reemplazar a una pareja que ya jugó', async () => {
  simularApi({
    ...base,
    [`GET /torneos/${torneo.id}`]: () => json(200, { ...torneo, estado: 'EN_JUEGO' }),
    [`GET /torneos/${torneo.id}/parejas`]: () =>
      json(
        200,
        parejas.map((p, i) => ({ ...p, jugo: i === 0 })),
      ),
  });
  abrir();
  await screen.findByRole('button', { name: 'Reemplazar a Vera y Luna' });
  expect(screen.queryByRole('button', { name: 'Reemplazar a Ruiz y Peralta' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Dar de baja a Vera y Luna' }));
  const dialogo = document.querySelector<HTMLElement>('dialog[open]')!;
  expect(
    within(dialogo).getByText(/pierde por W\.O\. todos los partidos que le quedan/),
  ).toBeInTheDocument();
});

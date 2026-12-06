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

const sesion = { 'POST /auth/refresh': () => json(200, sesionPrueba) };
const id = (n: number) => `6f1c1b0e-0000-4000-8000-${String(n).padStart(12, '0')}`;
const circuito = {
  id: id(10),
  nombre: 'Apertura',
  slug: 'apertura',
  tipoCategoria: 'PURA',
  valorCategoria: 6,
};
const norte = {
  id: id(20),
  nombre: 'Padel Norte',
  direccion: 'Av. Siempre Viva 123',
  canchas: [
    { id: id(30), nombre: 'Cancha 1' },
    { id: id(31), nombre: 'Cancha 2' },
  ],
};
const sur = {
  id: id(21),
  nombre: 'Padel Sur',
  direccion: 'Calle Falsa 456',
  canchas: [{ id: id(32), nombre: 'Cancha 7' }],
};
const torneo = {
  id: id(40),
  circuitoId: circuito.id,
  complejoId: norte.id,
  nombre: 'Copa Verano',
  tipo: 'MASCULINO',
  estado: 'BORRADOR',
  cupoParejas: 8,
  parejasConfirmadas: 0,
  inscripcionCierraEn: '2099-01-05T18:00:00-03:00',
  codigoPublico: null,
  bannerId: null,
  jornadas: [{ inicio: '2099-01-10T19:00:00-03:00', fin: '2099-01-10T21:00:00-03:00' }],
  canchaIds: [id(30), id(31)],
  avisos: [],
};
const catalogos = {
  'GET /circuitos': () => json(200, [circuito]),
  'GET /complejos': () => json(200, [norte, sur]),
};

const abrir = (ruta: string) =>
  render(
    <MemoryRouter initialEntries={[ruta]}>
      <App />
    </MemoryRouter>,
  );
const escribir = (etiqueta: string | RegExp, valor: string) =>
  fireEvent.change(screen.getByLabelText(etiqueta), { target: { value: valor } });
const tocar = (nombre: string | RegExp | HTMLElement, dentro: HTMLElement = document.body) =>
  fireEvent.click(
    typeof nombre === 'object' && 'tagName' in nombre
      ? nombre
      : within(dentro).getByRole('button', { name: nombre }),
  );
const hubo = (api: ReturnType<typeof simularApi>, metodo: string, fin: string) =>
  api.mock.calls.some(([url, init]) => init?.method === metodo && url.endsWith(fin));

function cuerpoDe(api: ReturnType<typeof simularApi>, clave: string) {
  const llamada = api.mock.calls.find(
    ([url, init]) => `${init?.method ?? 'GET'} ${url.replace('/api/v1', '')}` === clave,
  );
  return llamada![1]!.body as unknown;
}
const jsonDe = (api: ReturnType<typeof simularApi>, clave: string) =>
  JSON.parse(cuerpoDe(api, clave) as string) as unknown;

it('lista los torneos del circuito con el estado en español', async () => {
  simularApi({
    ...sesion,
    ...catalogos,
    [`GET /torneos?circuitoId=${circuito.id}`]: () =>
      json(200, [
        torneo,
        { ...torneo, id: id(41), nombre: 'Copa Otoño', estado: 'INSCRIPCION_ABIERTA' },
      ]),
  });
  abrir(`/circuitos/${circuito.id}`);
  expect(await screen.findByRole('link', { name: 'Copa Verano' })).toHaveAttribute(
    'href',
    `/torneos/${torneo.id}`,
  );
  expect(screen.getByText('Borrador')).toBeInTheDocument();
  expect(screen.getByText('Inscripción abierta')).toBeInTheDocument();
  expect(screen.getAllByText(/0 de 8 parejas confirmadas/)).toHaveLength(2);
  expect(screen.getByRole('button', { name: 'Nuevo torneo' })).toBeInTheDocument();
});

it('sin torneos muestra el estado vacío', async () => {
  simularApi({
    ...sesion,
    ...catalogos,
    [`GET /torneos?circuitoId=${circuito.id}`]: () => json(200, []),
  });
  abrir(`/circuitos/${circuito.id}`);
  expect(await screen.findByText('Este circuito todavía no tiene torneos.')).toBeInTheDocument();
});

it('crear: valida la jornada y las canchas, y manda las fechas con zona -03:00', async () => {
  const api = simularApi({
    ...sesion,
    ...catalogos,
    'POST /torneos': () =>
      json(201, {
        ...torneo,
        avisos: [
          {
            codigo: 'TURNOS_INSUFICIENTES',
            mensaje: 'Con 8 parejas hacen falta 10 turnos y hay 4.',
          },
        ],
      }),
    [`GET /torneos/${torneo.id}`]: () =>
      json(200, {
        ...torneo,
        avisos: [
          {
            codigo: 'TURNOS_INSUFICIENTES',
            mensaje: 'Con 8 parejas hacen falta 10 turnos y hay 4.',
          },
        ],
      }),
  });
  abrir(`/torneos/nuevo?circuito=${circuito.id}`);
  await screen.findByRole('form', { name: 'Nuevo torneo' });

  escribir('Nombre del torneo', 'Copa Verano');
  escribir('Tipo de torneo', 'MASCULINO');
  escribir(/Cupo de parejas/, '8');
  escribir('Cierre de la inscripción', '2099-01-05T18:00');
  escribir('Sede principal', norte.id);
  // Con la sede elegida arrancan marcadas todas sus canchas.
  const grupoNorte = screen.getByRole('group', { name: /Padel Norte/ });
  expect(
    within(grupoNorte)
      .getAllByRole('checkbox')
      .every((c) => (c as HTMLInputElement).checked),
  ).toBe(true);

  // Una jornada de 60 minutos no alcanza para un partido de 90.
  escribir('Inicio de la jornada 1', '2099-01-10T19:00');
  escribir('Fin de la jornada 1', '2099-01-10T20:00');
  tocar('Crear torneo');
  expect(
    await screen.findByText('La franja tiene que durar al menos 90 minutos.'),
  ).toBeInTheDocument();

  // Sin canchas tampoco se guarda.
  within(grupoNorte)
    .getAllByRole('checkbox')
    .forEach((c) => fireEvent.click(c));
  escribir('Fin de la jornada 1', '2099-01-10T21:00');
  tocar('Crear torneo');
  expect(await screen.findByText('Es obligatorio.')).toBeInTheDocument();
  expect(hubo(api, 'POST', '/torneos')).toBe(false);

  fireEvent.click(within(grupoNorte).getByRole('checkbox', { name: 'Cancha 1' }));
  fireEvent.click(within(screen.getByRole('group', { name: /Padel Sur/ })).getByRole('checkbox'));
  tocar('Crear torneo');

  // Después de guardar se ve el torneo con el aviso, bien visible.
  expect(await screen.findByRole('heading', { name: 'Copa Verano' })).toBeInTheDocument();
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Con 8 parejas hacen falta 10 turnos y hay 4.',
  );
  expect(jsonDe(api, 'POST /torneos')).toEqual({
    circuitoId: circuito.id,
    complejoId: norte.id,
    nombre: 'Copa Verano',
    tipo: 'MASCULINO',
    cupoParejas: 8,
    inscripcionCierraEn: '2099-01-05T18:00:00-03:00',
    jornadas: [{ inicio: '2099-01-10T19:00:00-03:00', fin: '2099-01-10T21:00:00-03:00' }],
    canchaIds: [id(30), id(32)],
  });
});

it('crear: se pueden agregar y quitar jornadas', async () => {
  simularApi({ ...sesion, ...catalogos });
  abrir('/torneos/nuevo');
  await screen.findByRole('form', { name: 'Nuevo torneo' });
  expect(screen.getByRole('button', { name: 'Quitar la jornada 1' })).toBeDisabled();
  tocar('Agregar jornada');
  expect(screen.getByLabelText('Inicio de la jornada 2')).toBeInTheDocument();
  tocar('Quitar la jornada 1');
  expect(screen.queryByLabelText('Inicio de la jornada 2')).not.toBeInTheDocument();
  expect(screen.getByLabelText('Inicio de la jornada 1')).toBeInTheDocument();
});

it('editar en borrador: todo se puede cambiar y se manda el formulario entero', async () => {
  const api = simularApi({
    ...sesion,
    ...catalogos,
    [`GET /torneos/${torneo.id}`]: () => json(200, torneo),
    [`PATCH /torneos/${torneo.id}`]: () => json(200, { ...torneo, nombre: 'Copa Nueva' }),
  });
  abrir(`/torneos/${torneo.id}`);
  tocar(await screen.findByRole('button', { name: 'Editar torneo' }));
  expect(await screen.findByLabelText('Tipo de torneo')).toBeEnabled();
  expect(screen.getByLabelText('Circuito')).toBeEnabled();
  expect(screen.getByLabelText('Cierre de la inscripción')).toBeEnabled();
  escribir('Nombre del torneo', 'Copa Nueva');
  tocar('Guardar cambios');
  expect(await screen.findByRole('heading', { name: 'Copa Nueva' })).toBeInTheDocument();
  expect(jsonDe(api, `PATCH /torneos/${torneo.id}`)).toMatchObject({
    nombre: 'Copa Nueva',
    tipo: 'MASCULINO',
    cupoParejas: 8,
    inscripcionCierraEn: '2099-01-05T18:00:00-03:00',
  });
});

it('editar con la inscripción cerrada: circuito, tipo y fecha de cierre quedan bloqueados y explicados', async () => {
  const cerrado = {
    ...torneo,
    estado: 'INSCRIPCION_CERRADA',
    codigoPublico: 'ab12cd34',
    inscripcionCierraEn: '2020-01-05T18:00:00-03:00',
    parejasConfirmadas: 3,
  };
  const api = simularApi({
    ...sesion,
    ...catalogos,
    [`GET /torneos/${torneo.id}`]: () => json(200, cerrado),
    [`PATCH /torneos/${torneo.id}`]: () => json(200, { ...cerrado, cupoParejas: 12 }),
  });
  abrir(`/torneos/${torneo.id}`);
  tocar(await screen.findByRole('button', { name: 'Editar torneo' }));
  await screen.findByRole('form', { name: 'Editar torneo' });
  expect(screen.getByLabelText('Circuito')).toBeDisabled();
  expect(screen.getByLabelText('Tipo de torneo')).toBeDisabled();
  expect(screen.getByLabelText('Cierre de la inscripción')).toBeDisabled();
  expect(screen.getAllByText(/solo en borrador/)).toHaveLength(2);
  expect(screen.getByText(/reabrí la inscripción/)).toBeInTheDocument();
  expect(screen.getByText(/3 parejas confirmadas/)).toBeInTheDocument();
  expect(screen.getByLabelText('Nombre del torneo')).toBeEnabled();

  escribir(/Cupo de parejas/, '12');
  tocar('Guardar cambios');
  await waitFor(() => expect(screen.queryByRole('form', { name: 'Editar torneo' })).toBeNull());
  // Lo bloqueado viaja con su valor de siempre: la API no lo toma como un cambio.
  expect(jsonDe(api, `PATCH /torneos/${torneo.id}`)).toMatchObject({
    cupoParejas: 12,
    tipo: 'MASCULINO',
    circuitoId: circuito.id,
    inscripcionCierraEn: '2020-01-05T18:00:00-03:00',
  });
});

it('un torneo en juego no se edita ni se abre', async () => {
  simularApi({
    ...sesion,
    ...catalogos,
    [`GET /torneos/${torneo.id}`]: () => json(200, { ...torneo, estado: 'EN_JUEGO' }),
  });
  abrir(`/torneos/${torneo.id}`);
  expect(await screen.findByText(/ya no se puede editar/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Editar torneo' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /inscripción/ })).not.toBeInTheDocument();
});

it('editar: ESTADO_INVALIDO se explica y refresca el torneo', async () => {
  let lecturas = 0;
  simularApi({
    ...sesion,
    ...catalogos,
    [`GET /torneos/${torneo.id}`]: () => {
      lecturas += 1;
      return json(200, torneo);
    },
    [`PATCH /torneos/${torneo.id}`]: () =>
      errorApi(409, 'ESTADO_INVALIDO', 'No se puede hacer esto con el torneo en juego.'),
  });
  abrir(`/torneos/${torneo.id}`);
  tocar(await screen.findByRole('button', { name: 'Editar torneo' }));
  await screen.findByRole('form', { name: 'Editar torneo' });
  tocar('Guardar cambios');
  const alerta = await screen.findByRole('alert');
  expect(alerta).toHaveTextContent('No se puede hacer esto con el torneo en juego.');
  expect(alerta).toHaveTextContent(/ya no está en un estado que permita este cambio/);
  await waitFor(() => expect(lecturas).toBeGreaterThan(1));
});

it('abrir la inscripción: pide confirmación y muestra el link con su código para copiar', async () => {
  const abierto = { ...torneo, estado: 'INSCRIPCION_ABIERTA', codigoPublico: 'ab12cd34' };
  const api = simularApi({
    ...sesion,
    ...catalogos,
    [`GET /torneos/${torneo.id}`]: () => json(200, torneo),
    [`POST /torneos/${torneo.id}/abrir-inscripcion`]: () => json(200, abierto),
  });
  const escribirPortapapeles = vi.fn(() => Promise.resolve());
  vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText: escribirPortapapeles } });
  abrir(`/torneos/${torneo.id}`);
  expect(await screen.findByText(/El link para compartir se crea al abrir/)).toBeInTheDocument();
  tocar('Abrir inscripción');
  const dialogo = screen.getByRole('dialog');
  expect(within(dialogo).getByText('¿Abrir la inscripción?')).toBeInTheDocument();
  // Con la fecha de cierre a futuro no hace falta pedir otra.
  expect(within(dialogo).queryByLabelText(/fecha de cierre/)).not.toBeInTheDocument();
  tocar('Abrir inscripción', dialogo);

  const link = `${window.location.origin}/t/ab12cd34`;
  expect(await screen.findByText(link)).toBeInTheDocument();
  expect(screen.getByText('Inscripción abierta')).toBeInTheDocument();
  expect(jsonDe(api, `POST /torneos/${torneo.id}/abrir-inscripcion`)).toEqual({});

  tocar('Copiar link');
  expect(escribirPortapapeles).toHaveBeenCalledWith(link);
  expect(await screen.findByText('Link copiado.')).toBeInTheDocument();
});

it('reabrir: pide una nueva fecha de cierre y la manda con zona', async () => {
  const cerrado = {
    ...torneo,
    estado: 'INSCRIPCION_CERRADA',
    codigoPublico: 'ab12cd34',
    inscripcionCierraEn: '2020-01-05T18:00:00-03:00',
  };
  const api = simularApi({
    ...sesion,
    ...catalogos,
    [`GET /torneos/${torneo.id}`]: () => json(200, cerrado),
    [`POST /torneos/${torneo.id}/abrir-inscripcion`]: () =>
      json(200, { ...cerrado, estado: 'INSCRIPCION_ABIERTA' }),
  });
  abrir(`/torneos/${torneo.id}`);
  tocar(await screen.findByRole('button', { name: 'Reabrir inscripción' }));
  const dialogo = screen.getByRole('dialog');
  expect(within(dialogo).getByText(/se borra el fixture/)).toBeInTheDocument();
  tocar('Reabrir inscripción', dialogo);
  expect(await within(dialogo).findByText(/Ingresá hasta cuándo/)).toBeInTheDocument();
  expect(hubo(api, 'POST', '/abrir-inscripcion')).toBe(false);

  fireEvent.change(within(dialogo).getByLabelText(/Nueva fecha de cierre/), {
    target: { value: '2099-03-01T20:30' },
  });
  tocar('Reabrir inscripción', dialogo);
  expect(await screen.findByText('Inscripción abierta')).toBeInTheDocument();
  expect(jsonDe(api, `POST /torneos/${torneo.id}/abrir-inscripcion`)).toEqual({
    inscripcionCierraEn: '2099-03-01T20:30:00-03:00',
  });
});

it('abrir la inscripción: ESTADO_INVALIDO queda a la vista dentro de la confirmación', async () => {
  simularApi({
    ...sesion,
    ...catalogos,
    [`GET /torneos/${torneo.id}`]: () => json(200, torneo),
    [`POST /torneos/${torneo.id}/abrir-inscripcion`]: () =>
      errorApi(409, 'ESTADO_INVALIDO', 'No se puede hacer esto con el torneo en juego.'),
  });
  abrir(`/torneos/${torneo.id}`);
  tocar(await screen.findByRole('button', { name: 'Abrir inscripción' }));
  const dialogo = screen.getByRole('dialog');
  tocar('Abrir inscripción', dialogo);
  expect(await within(dialogo).findByRole('alert')).toHaveTextContent(
    'No se puede hacer esto con el torneo en juego.',
  );
});

it('un torneo de otro dueño se muestra como no encontrado', async () => {
  simularApi({
    ...sesion,
    [`GET /torneos/${torneo.id}`]: () => errorApi(404, 'NO_ENCONTRADO', 'No existe.'),
  });
  abrir(`/torneos/${torneo.id}`);
  expect(await screen.findByText('No encontramos ese torneo.')).toBeInTheDocument();
});

function simularImagen(pesoJpeg: number) {
  vi.stubGlobal(
    'createImageBitmap',
    vi.fn(() => Promise.resolve({ width: 2000, height: 1000, close: vi.fn() })),
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    fillRect: vi.fn(),
    drawImage: vi.fn(),
  } as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb, tipo) =>
    cb(new Blob([new Uint8Array(pesoJpeg)], { type: tipo })),
  );
}
const elegirArchivo = () =>
  fireEvent.change(screen.getByLabelText('Imagen del banner'), {
    target: { files: [new File(['x'], 'portada.png', { type: 'image/png' })] },
  });

it('banner: se achica, se sube como JPEG y se puede quitar con confirmación', async () => {
  simularImagen(1000);
  const api = simularApi({
    ...sesion,
    ...catalogos,
    [`GET /torneos/${torneo.id}`]: () => json(200, torneo),
    [`PUT /torneos/${torneo.id}/banner`]: () => json(200, { ...torneo, bannerId: id(50) }),
    [`DELETE /torneos/${torneo.id}/banner`]: () => json(204),
  });
  abrir(`/torneos/${torneo.id}`);
  expect(await screen.findByText('Este torneo todavía no tiene banner.')).toBeInTheDocument();
  elegirArchivo();
  expect(await screen.findByText('Este torneo tiene un banner cargado.')).toBeInTheDocument();
  const [, init] = api.mock.calls.find(([, i]) => i?.method === 'PUT')!;
  expect(init!.body).toBeInstanceOf(Blob);
  expect((init!.body as Blob).type).toBe('image/jpeg');
  expect((init!.headers as Record<string, string>)['Content-Type']).toBe('image/jpeg');

  api.mockClear();
  // Después de quitarlo, la pantalla vuelve a leer el torneo sin banner.
  api.mockImplementation((url: string, i?: RequestInit) => {
    const clave = `${i?.method ?? 'GET'} ${url.replace('/api/v1', '')}`;
    if (clave.startsWith('DELETE')) return Promise.resolve(json(204));
    return Promise.resolve(json(200, torneo));
  });
  tocar('Quitar banner');
  tocar('Quitar banner', screen.getByRole('dialog'));
  expect(await screen.findByText('Este torneo todavía no tiene banner.')).toBeInTheDocument();
  expect(api.mock.calls.some(([, i]) => i?.method === 'DELETE')).toBe(true);
});

it('banner: si no se puede achicar a 500 KB, lo dice y no sube nada', async () => {
  simularImagen(900_000);
  const api = simularApi({
    ...sesion,
    ...catalogos,
    [`GET /torneos/${torneo.id}`]: () => json(200, torneo),
  });
  abrir(`/torneos/${torneo.id}`);
  await screen.findByText('Este torneo todavía no tiene banner.');
  elegirArchivo();
  expect(await screen.findByRole('alert')).toHaveTextContent(/sigue pesando más de 500 KB/);
  expect(api.mock.calls.some(([, i]) => i?.method === 'PUT')).toBe(false);
});

it('banner: muestra el error de la API (por ejemplo, no es JPEG)', async () => {
  simularImagen(1000);
  simularApi({
    ...sesion,
    ...catalogos,
    [`GET /torneos/${torneo.id}`]: () => json(200, torneo),
    [`PUT /torneos/${torneo.id}/banner`]: () =>
      errorApi(400, 'VALIDACION', 'Hay datos que faltan o no son válidos.', [
        { field: 'banner', message: 'El banner tiene que ser una imagen JPEG.' } as never,
      ]),
  });
  abrir(`/torneos/${torneo.id}`);
  await screen.findByText('Este torneo todavía no tiene banner.');
  elegirArchivo();
  expect(await screen.findByRole('alert')).toHaveTextContent(/datos que faltan/);
});

it('cancelar: pide confirmación, cancela el torneo y deja de ofrecer la acción', async () => {
  const api = simularApi({
    ...sesion,
    ...catalogos,
    [`GET /torneos/${torneo.id}`]: () => json(200, { ...torneo, estado: 'INSCRIPCION_ABIERTA' }),
    [`POST /torneos/${torneo.id}/cancelar`]: () => json(200, { ...torneo, estado: 'CANCELADO' }),
  });
  abrir(`/torneos/${torneo.id}`);
  tocar(await screen.findByRole('button', { name: 'Cancelar torneo' }));
  expect(hubo(api, 'POST', '/cancelar')).toBe(false);
  tocar('Cancelar torneo', screen.getByRole('dialog'));
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: 'Cancelar torneo', hidden: true })).toBeNull(),
  );
  expect(hubo(api, 'POST', '/cancelar')).toBe(true);
});

it('cancelar: ESTADO_INVALIDO queda a la vista dentro de la confirmación', async () => {
  simularApi({
    ...sesion,
    ...catalogos,
    [`GET /torneos/${torneo.id}`]: () => json(200, { ...torneo, estado: 'EN_JUEGO' }),
    [`POST /torneos/${torneo.id}/cancelar`]: () =>
      errorApi(409, 'ESTADO_INVALIDO', 'El torneo ya finalizó.'),
  });
  abrir(`/torneos/${torneo.id}`);
  tocar(await screen.findByRole('button', { name: 'Cancelar torneo' }));
  const dialogo = screen.getByRole('dialog');
  tocar('Cancelar torneo', dialogo);
  expect(await within(dialogo).findByRole('alert')).toHaveTextContent('El torneo ya finalizó.');
});

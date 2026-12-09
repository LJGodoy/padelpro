import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { fijarSesion } from '../../api/cliente';
import { errorApi, json, sesionPrueba, simularApi } from '../../pruebas-http';

beforeEach(() => fijarSesion(null));
afterEach(() => vi.unstubAllGlobals());

const sesion = { 'POST /auth/refresh': () => json(200, sesionPrueba) };
const id = (n: number) => `6f1c1b0e-0000-4000-8000-${String(n).padStart(12, '0')}`;
const circuito = {
  id: id(10),
  nombre: 'Apertura',
  slug: 'apertura',
  tipo: 'MASCULINO',
  tipoCategoria: 'PURA',
  valorCategoria: 6,
};
const complejo = {
  id: id(20),
  nombre: 'Padel Norte',
  direccion: 'Av. Siempre Viva 123',
  canchas: [{ id: id(30), nombre: 'Cancha 1' }],
};

const abrir = (ruta: string) =>
  render(
    <MemoryRouter initialEntries={[ruta]}>
      <App />
    </MemoryRouter>,
  );
const escribir = (etiqueta: string | RegExp, valor: string) =>
  fireEvent.change(screen.getByLabelText(etiqueta), { target: { value: valor } });
const tocar = (boton: string | RegExp | HTMLElement) =>
  fireEvent.click(
    typeof boton === 'object' && 'tagName' in boton
      ? boton
      : screen.getByRole('button', { name: boton }),
  );

function cuerpoDe(api: ReturnType<typeof simularApi>, clave: string) {
  const llamada = api.mock.calls.find(
    ([url, init]) => `${init?.method} ${url.replace('/api/v1', '')}` === clave,
  );
  return JSON.parse(llamada![1]!.body as string) as unknown;
}

it('lista los circuitos con categoría y dirección pública', async () => {
  simularApi({
    ...sesion,
    'GET /circuitos': () =>
      json(200, [
        circuito,
        {
          ...circuito,
          id: id(11),
          nombre: 'Suma',
          slug: 'suma',
          tipoCategoria: 'SUMA',
          valorCategoria: 12,
        },
      ]),
  });
  abrir('/panel');
  expect(await screen.findByRole('heading', { name: 'Apertura' })).toBeInTheDocument();
  expect(screen.getByText('Masculino · Pura 6ta')).toBeInTheDocument();
  expect(screen.getByText('Masculino · Suma 12')).toBeInTheDocument();
  expect(screen.getByText(/Dirección pública: .*\/c\/apertura/)).toBeInTheDocument();
});

it('sin circuitos muestra el estado vacío', async () => {
  simularApi({ ...sesion, 'GET /circuitos': () => json(200, []) });
  abrir('/panel');
  expect(await screen.findByText('Todavía no cargaste circuitos.')).toBeInTheDocument();
});

it('si la lista falla ofrece reintentar', async () => {
  let intento = 0;
  simularApi({
    ...sesion,
    'GET /circuitos': () =>
      ++intento === 1 ? errorApi(500, 'ERROR_INTERNO', 'Falló.') : json(200, [circuito]),
  });
  abrir('/panel');
  tocar(await screen.findByRole('button', { name: 'Reintentar' }));
  expect(await screen.findByRole('heading', { name: 'Apertura' })).toBeInTheDocument();
});

it('crear un circuito valida el rango según el tipo y no llama a la API si es inválido', async () => {
  const api = simularApi({ ...sesion, 'GET /circuitos': () => json(200, []) });
  abrir('/panel');
  tocar(await screen.findByRole('button', { name: 'Nuevo circuito' }));
  expect(screen.getByLabelText('Valor (de 1 a 8)')).toBeInTheDocument();
  escribir('Nombre del circuito', 'Apertura');
  escribir(/Valor/, '9');
  tocar('Crear circuito');
  expect(await screen.findByText('Tiene que ser de 1 a 8.')).toBeInTheDocument();
  escribir('Tipo de categoría', 'SUMA');
  expect(screen.getByLabelText('Valor (de 2 a 16)')).toBeInTheDocument();
  escribir(/Valor/, '1');
  tocar('Crear circuito');
  await waitFor(() => expect(screen.getByText('Tiene que ser de 2 a 16.')).toBeInTheDocument());
  expect(screen.getByLabelText('Nombre del circuito')).toHaveValue('Apertura');
  expect(
    api.mock.calls.some(
      ([, init]) => init?.method === 'POST' && init.body && String(init.body).includes('Apertura'),
    ),
  ).toBe(false);
});

it('crear un circuito lo envía y refresca la lista', async () => {
  let creado = false;
  const api = simularApi({
    ...sesion,
    'GET /circuitos': () => json(200, creado ? [circuito] : []),
    'POST /circuitos': () => {
      creado = true;
      return json(201, circuito);
    },
  });
  abrir('/panel');
  tocar(await screen.findByRole('button', { name: 'Nuevo circuito' }));
  escribir('Nombre del circuito', 'Apertura');
  escribir(/Valor/, '6');
  tocar('Crear circuito');
  expect(await screen.findByRole('heading', { name: 'Apertura' })).toBeInTheDocument();
  expect(cuerpoDe(api, 'POST /circuitos')).toEqual({
    nombre: 'Apertura',
    tipo: 'MASCULINO',
    tipoCategoria: 'PURA',
    valorCategoria: 6,
  });
  expect(screen.queryByRole('form', { name: 'Nuevo circuito' })).not.toBeInTheDocument();
});

it('muestra el error de validación del servidor en el campo', async () => {
  simularApi({
    ...sesion,
    'GET /circuitos': () => json(200, []),
    'POST /circuitos': () =>
      json(400, {
        error: {
          code: 'VALIDACION',
          message: 'Revisá los datos.',
          details: [{ field: 'nombre', message: 'Ese nombre no se puede usar.' }],
        },
      }),
  });
  abrir('/panel');
  tocar(await screen.findByRole('button', { name: 'Nuevo circuito' }));
  escribir('Nombre del circuito', 'Apertura');
  escribir(/Valor/, '6');
  tocar('Crear circuito');
  expect(await screen.findByText('Ese nombre no se puede usar.')).toBeInTheDocument();
  expect(screen.getByText('Revisá los datos.')).toBeInTheDocument();
});

it('editar el nombre guarda solo el nombre y aclara que la dirección no cambia', async () => {
  let actual = circuito;
  const api = simularApi({
    ...sesion,
    'GET /circuitos': () => json(200, [actual]),
    [`PATCH /circuitos/${circuito.id}`]: () => {
      actual = { ...circuito, nombre: 'Clausura' };
      return json(200, actual);
    },
  });
  abrir('/panel');
  tocar(await screen.findByRole('button', { name: 'Editar nombre de Apertura' }));
  expect(screen.getByText(/La dirección pública no cambia/)).toBeInTheDocument();
  escribir('Nombre del circuito', 'Clausura');
  tocar('Guardar nombre');
  expect(await screen.findByRole('heading', { name: 'Clausura' })).toBeInTheDocument();
  expect(cuerpoDe(api, `PATCH /circuitos/${circuito.id}`)).toEqual({ nombre: 'Clausura' });
  expect(screen.getByText(/\/c\/apertura/)).toBeInTheDocument();
});

it('el panel enlaza a complejos y conserva Salir', async () => {
  simularApi({ ...sesion, 'GET /circuitos': () => json(200, []) });
  abrir('/panel');
  expect(await screen.findByRole('link', { name: 'Complejos y canchas' })).toHaveAttribute(
    'href',
    '/complejos',
  );
  expect(screen.getByRole('button', { name: 'Salir' })).toBeInTheDocument();
});

it('lista los complejos con sus canchas', async () => {
  simularApi({
    ...sesion,
    'GET /complejos': () =>
      json(200, [complejo, { ...complejo, id: id(21), nombre: 'Sin canchas', canchas: [] }]),
  });
  abrir('/complejos');
  const tarjeta = (await screen.findByRole('heading', { name: 'Padel Norte' })).closest('li')!;
  expect(within(tarjeta).getByText('Av. Siempre Viva 123')).toBeInTheDocument();
  expect(within(tarjeta).getByText('Cancha 1')).toBeInTheDocument();
  expect(screen.getByText('Todavía no cargaste canchas.')).toBeInTheDocument();
});

it('sin complejos muestra el estado vacío', async () => {
  simularApi({ ...sesion, 'GET /complejos': () => json(200, []) });
  abrir('/complejos');
  expect(await screen.findByText('Todavía no cargaste complejos.')).toBeInTheDocument();
});

it('crear un complejo pide nombre y dirección', async () => {
  let creado = false;
  const api = simularApi({
    ...sesion,
    'GET /complejos': () => json(200, creado ? [complejo] : []),
    'POST /complejos': () => {
      creado = true;
      return json(201, complejo);
    },
  });
  abrir('/complejos');
  tocar(await screen.findByRole('button', { name: 'Nuevo complejo' }));
  tocar('Crear complejo');
  expect(await screen.findAllByText('Es obligatorio.')).toHaveLength(2);
  escribir('Nombre del complejo', 'Padel Norte');
  escribir('Dirección', 'Av. Siempre Viva 123');
  tocar('Crear complejo');
  expect(await screen.findByRole('heading', { name: 'Padel Norte' })).toBeInTheDocument();
  expect(cuerpoDe(api, 'POST /complejos')).toEqual({
    nombre: 'Padel Norte',
    direccion: 'Av. Siempre Viva 123',
  });
});

it('editar un complejo cambia nombre y dirección', async () => {
  let actual = complejo;
  const api = simularApi({
    ...sesion,
    'GET /complejos': () => json(200, [actual]),
    [`PATCH /complejos/${complejo.id}`]: () => {
      actual = { ...complejo, direccion: 'Calle Nueva 1' };
      return json(200, actual);
    },
  });
  abrir('/complejos');
  tocar(await screen.findByRole('button', { name: 'Editar Padel Norte' }));
  expect(screen.getByLabelText('Nombre del complejo')).toHaveValue('Padel Norte');
  escribir('Dirección', 'Calle Nueva 1');
  tocar('Guardar cambios');
  expect(await screen.findByText('Calle Nueva 1')).toBeInTheDocument();
  expect(cuerpoDe(api, `PATCH /complejos/${complejo.id}`)).toEqual({
    nombre: 'Padel Norte',
    direccion: 'Calle Nueva 1',
  });
});

it('agregar una cancha la suma a la lista', async () => {
  let canchas = complejo.canchas;
  const api = simularApi({
    ...sesion,
    'GET /complejos': () => json(200, [{ ...complejo, canchas }]),
    [`POST /complejos/${complejo.id}/canchas`]: () => {
      const nueva = { id: id(31), nombre: 'Cancha 2' };
      canchas = [...canchas, nueva];
      return json(201, nueva);
    },
  });
  abrir('/complejos');
  tocar(await screen.findByRole('button', { name: 'Agregar cancha a Padel Norte' }));
  escribir('Nombre o número de la cancha', 'Cancha 2');
  tocar('Agregar cancha');
  expect(await screen.findByText('Cancha 2')).toBeInTheDocument();
  expect(cuerpoDe(api, `POST /complejos/${complejo.id}/canchas`)).toEqual({ nombre: 'Cancha 2' });
});

it('una cancha repetida muestra el error del servidor y conserva lo escrito', async () => {
  simularApi({
    ...sesion,
    'GET /complejos': () => json(200, [complejo]),
    [`POST /complejos/${complejo.id}/canchas`]: () =>
      json(400, {
        error: {
          code: 'VALIDACION',
          message: 'Revisá los datos.',
          details: [{ field: 'nombre', message: 'Ya hay una cancha con ese nombre.' }],
        },
      }),
  });
  abrir('/complejos');
  tocar(await screen.findByRole('button', { name: 'Agregar cancha a Padel Norte' }));
  escribir('Nombre o número de la cancha', 'Cancha 1');
  tocar('Agregar cancha');
  expect(await screen.findByText('Ya hay una cancha con ese nombre.')).toBeInTheDocument();
  expect(screen.getByLabelText('Nombre o número de la cancha')).toHaveValue('Cancha 1');
});

it('el formulario de circuito pide el tipo de torneos, avisa que no se cambia y lo envía', async () => {
  const api = simularApi({
    ...sesion,
    'GET /circuitos': () => json(200, []),
    'POST /circuitos': () => json(201, { ...circuito, tipo: 'MIXTO' }),
  });
  abrir('/panel');
  tocar(await screen.findByRole('button', { name: 'Nuevo circuito' }));
  const tipo = screen.getByLabelText('Tipo de torneos');
  expect(
    within(tipo)
      .getAllByRole('option')
      .map((o) => o.textContent),
  ).toEqual(['Femenino', 'Masculino', 'Mixto']);
  expect(screen.getByText(/No se puede cambiar después/)).toBeInTheDocument();
  escribir('Tipo de torneos', 'MIXTO');
  escribir('Nombre del circuito', 'Mixto A');
  escribir(/Valor/, '6');
  tocar('Crear circuito');
  await waitFor(() => expect(api.mock.calls.some(([, i]) => i?.method === 'POST')).toBe(true));
  expect(cuerpoDe(api, 'POST /circuitos')).toMatchObject({ tipo: 'MIXTO' });
});

import { expect } from '@playwright/test';
import type { APIRequestContext, Page } from '@playwright/test';

export interface Dueno {
  nombre: string;
  apellido: string;
  email: string;
  password: string;
}

// Un sufijo por corrida: la base se recrea, pero así dos corridas seguidas nunca comparten nada.
const corrida = Date.now().toString(36);
export const duenoNuevo = (n: string): Dueno => ({
  nombre: 'Dueño',
  apellido: n,
  email: `${n}.${corrida}@e2e.test`,
  password: 'clave-de-prueba-123',
});

/** Fecha y hora argentinas de dentro de `dias` días, para <input type="datetime-local">. */
export function enDias(dias: number, hora: string): string {
  const argentina = new Date(Date.now() + dias * 86_400_000 - 3 * 3_600_000);
  return `${argentina.toISOString().slice(0, 10)}T${hora}`;
}
export const conZona = (local: string) => `${local}:00-03:00`;

export interface Jugador {
  nombre: string;
  apellido: string;
  dni: string;
  sexo: 'MASCULINO' | 'FEMENINO';
  categoria: number;
  telefono: string;
}
/** Jugador masculino de 6ta: cumple un circuito puro de 6ta masculino. */
export const jugador = (apellido: string, dni: number): Jugador => ({
  nombre: 'Juan',
  apellido,
  dni: String(dni),
  sexo: 'MASCULINO',
  categoria: 6,
  telefono: '1155550000',
});

/** Cliente de la API (por el proxy de la web) con la credencial del dueño. */
export class Api {
  constructor(
    private readonly request: APIRequestContext,
    private token = '',
  ) {}

  private async pedir<T>(metodo: string, ruta: string, data?: unknown): Promise<T> {
    const r = await this.request.fetch(`/api/v1${ruta}`, {
      method: metodo,
      data,
      headers: this.token ? { Authorization: `Bearer ${this.token}` } : {},
    });
    expect(r.ok(), `${metodo} ${ruta}: ${r.status()} ${await r.text()}`).toBe(true);
    return (r.status() === 204 ? undefined : await r.json()) as T;
  }
  get = <T>(ruta: string) => this.pedir<T>('GET', ruta);
  post = <T>(ruta: string, data?: unknown) => this.pedir<T>('POST', ruta, data);
  put = <T>(ruta: string, data?: unknown) => this.pedir<T>('PUT', ruta, data);

  async registrar(d: Dueno) {
    const s = await this.post<{ accessToken: string }>('/auth/registro', d);
    this.token = s.accessToken;
    return this;
  }

  async ingresar(d: Dueno) {
    const s = await this.post<{ accessToken: string }>('/auth/login', d);
    this.token = s.accessToken;
    return this;
  }
}

interface Id {
  id: string;
}
export interface TorneoCreado {
  circuito: { id: string; slug: string };
  torneo: { id: string; codigoPublico: string };
}

/** Circuito puro de 6ta, un complejo con dos canchas y un torneo (masculino, como su circuito) con la inscripción abierta. */
export async function torneoAbierto(api: Api, nombre: string, cupo: number): Promise<TorneoCreado> {
  const circuito = await api.post<Id & { slug: string }>('/circuitos', {
    nombre: `Circuito ${nombre}`,
    tipo: 'MASCULINO',
    tipoCategoria: 'PURA',
    valorCategoria: 6,
  });
  const complejo = await api.post<Id>('/complejos', {
    nombre: `Club ${nombre}`,
    direccion: 'Calle 1',
  });
  await api.post(`/complejos/${complejo.id}/canchas`, { nombre: 'Cancha 1' });
  await api.post(`/complejos/${complejo.id}/canchas`, { nombre: 'Cancha 2' });
  const torneo = await api.post<Id>('/torneos', {
    circuitoId: circuito.id,
    complejoId: complejo.id,
    nombre: `Torneo ${nombre}`,
    cupoParejas: cupo,
    inscripcionCierraEn: conZona(enDias(5, '12:00')),
    jornadas: [
      { inicio: conZona(enDias(10, '09:00')), fin: conZona(enDias(10, '23:00')) },
      { inicio: conZona(enDias(11, '09:00')), fin: conZona(enDias(11, '23:00')) },
    ],
  });
  const abierto = await api.post<Id & { codigoPublico: string }>(
    `/torneos/${torneo.id}/abrir-inscripcion`,
    {},
  );
  return { circuito, torneo: abierto };
}

/** Un jugador "Soy nuevo/a" en el formulario público, dentro de la sección "Jugador n". */
async function cargarNuevo(page: Page, n: 1 | 2, j: Jugador) {
  const seccion = page.getByRole('region', { name: `Jugador ${n}` });
  await seccion.getByRole('button', { name: 'Soy nuevo/a' }).click();
  await seccion.getByLabel('Nombre').fill(j.nombre);
  await seccion.getByLabel('Apellido').fill(j.apellido);
  await seccion.getByLabel('DNI').fill(j.dni);
  await seccion.getByLabel('Sexo').selectOption(j.sexo);
  await seccion.getByLabel('Categoría').selectOption({ label: '6ta' });
  await seccion.getByLabel('Teléfono').fill(j.telefono);
  await seccion.getByRole('button', { name: 'Guardar mis datos' }).click();
  await expect(seccion.getByText(`${j.nombre} ${j.apellido}`)).toBeVisible();
}

/** Inscribe una pareja por el link público, como lo haría un jugador desde el celular. */
export async function inscribirPorLink(page: Page, codigo: string, uno: Jugador, dos: Jugador) {
  await page.goto(`/t/${codigo}/inscripcion`);
  await cargarNuevo(page, 1, uno);
  await cargarNuevo(page, 2, dos);
  await page.getByRole('button', { name: 'Inscribirse' }).click();
  await expect(page.getByRole('heading', { name: 'Tu pareja quedó anotada' })).toBeVisible();
}

export async function ingresar(page: Page, d: Dueno) {
  await page.goto('/ingresar');
  await page.getByLabel('Mail').fill(d.email);
  await page.getByLabel('Contraseña').fill(d.password);
  await page.getByRole('button', { name: 'Ingresar' }).click();
  await expect(page.getByRole('heading', { name: 'Mis circuitos' })).toBeVisible();
}

/** Confirma el diálogo abierto con el botón de ese nombre. */
export const confirmarDialogo = (page: Page, boton: string) =>
  page.getByRole('dialog').getByRole('button', { name: boton, exact: true }).click();

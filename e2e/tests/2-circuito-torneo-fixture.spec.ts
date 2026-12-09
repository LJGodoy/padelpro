import { expect, test } from '@playwright/test';
import { Api, confirmarDialogo, duenoNuevo, enDias, ingresar, jugador } from './ayudas';

// Recorridos 2, 3 y 4: comparten el mismo circuito y torneo, así que van en orden.
test.describe.configure({ mode: 'serial' });

const dueno = duenoNuevo('recorrido');
// Doce jugadores distintos: seis parejas.
const apellidos =
  'Aguirre Bravo Cabrera Diaz Elizalde Ferreyra Gomez Herrera Ibarra Juarez Kramer Luna'.split(' ');

// Lo que un recorrido le deja al siguiente.
const datos = { circuitoId: '', slug: '', torneoId: '', codigo: '', campeon: [] as string[] };

const idDe = (url: string, parte: string) =>
  new URL(url).pathname.split(`/${parte}/`)[1]!.split('/')[0]!;

test('2. el dueño crea el circuito y el torneo, carga las parejas y arma el fixture', async ({
  page,
}) => {
  // Cuenta nueva: no hace falta aprobación ni mail.
  await page.goto('/registro');
  await page.getByLabel('Nombre', { exact: true }).fill(dueno.nombre);
  await page.getByLabel('Apellido').fill(dueno.apellido);
  await page.getByLabel('Mail').fill(dueno.email);
  await page.getByLabel('Contraseña').fill(dueno.password);
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(page.getByRole('heading', { name: 'Mis circuitos' })).toBeVisible();

  // Complejo con dos canchas.
  await page.getByRole('link', { name: 'Complejos y canchas' }).click();
  await page.getByRole('button', { name: 'Nuevo complejo' }).click();
  await page.getByLabel('Nombre del complejo').fill('Club Recorrido');
  await page.getByLabel('Dirección').fill('Calle 123');
  await page.getByRole('button', { name: 'Crear complejo' }).click();
  for (const cancha of ['Cancha 1', 'Cancha 2']) {
    await page.getByRole('button', { name: 'Agregar cancha a Club Recorrido' }).click();
    await page.getByLabel('Nombre o número de la cancha').fill(cancha);
    await page.getByRole('button', { name: 'Agregar cancha', exact: true }).click();
    await expect(page.getByText(cancha, { exact: true })).toBeVisible();
  }

  // Circuito puro de 6ta, masculino.
  await page.getByRole('link', { name: 'Mis circuitos' }).click();
  await page.getByRole('button', { name: 'Nuevo circuito' }).click();
  await page.getByLabel('Nombre del circuito').fill('Circuito Recorrido');
  await page.getByLabel('Tipo de torneos').selectOption('MASCULINO');
  await page.getByLabel(/^Valor/).fill('6');
  await page.getByRole('button', { name: 'Crear circuito' }).click();
  await expect(page.getByText('Pura 6ta')).toBeVisible();
  const enlace = page.getByRole('link', { name: 'Torneos de Circuito Recorrido' });
  datos.circuitoId = (await enlace.getAttribute('href'))!.split('/').pop()!;
  datos.slug = (await page.getByText(/Dirección pública/).textContent())!.split('/c/')[1]!;

  // Torneo con dos jornadas.
  await enlace.click();
  await page.getByRole('button', { name: 'Nuevo torneo' }).click();
  await page.getByLabel('Nombre del torneo').fill('Torneo Recorrido');
  await page.getByLabel(/^Cupo de parejas/).fill('6');
  await page.getByLabel('Cierre de la inscripción').fill(enDias(5, '12:00'));
  await page.getByLabel('Inicio de la jornada 1').fill(enDias(10, '09:00'));
  await page.getByLabel('Fin de la jornada 1').fill(enDias(10, '23:00'));
  await page.getByRole('button', { name: 'Agregar jornada' }).click();
  await page.getByLabel('Inicio de la jornada 2').fill(enDias(11, '09:00'));
  await page.getByLabel('Fin de la jornada 2').fill(enDias(11, '23:00'));
  await page.getByRole('button', { name: 'Crear torneo' }).click();
  await expect(page.getByRole('heading', { name: 'Torneo Recorrido' })).toBeVisible();
  datos.torneoId = idDe(page.url(), 'torneos');

  // Abre la inscripción y toma el link público.
  await page.getByRole('button', { name: 'Abrir inscripción' }).click();
  await confirmarDialogo(page, 'Abrir inscripción');
  await expect(page.getByRole('heading', { name: 'Link para compartir' })).toBeVisible();
  datos.codigo = idDe((await page.getByText(/\/t\//).textContent())!, 't');

  // Seis parejas anotadas y confirmadas (por la API: la carga manual ya la prueban los tests de la web).
  const api = await new Api(page.request).ingresar(dueno);
  for (let i = 0; i < 6; i++) {
    const pareja = await api.post<{ id: string }>(`/torneos/${datos.torneoId}/parejas`, {
      jugadores: [
        jugador(apellidos[2 * i]!, 40000000 + 2 * i),
        jugador(apellidos[2 * i + 1]!, 40000001 + 2 * i),
      ],
    });
    await api.put(`/parejas/${pareja.id}/confirmacion`, { confirmada: true });
  }

  // Cierra la inscripción y arma el fixture desde la pantalla de inscriptos y la del fixture.
  await page.goto(`/torneos/${datos.torneoId}/inscriptos`);
  await expect(page.getByText(/^6 confirmadas de 6$/)).toBeVisible();
  await page.getByRole('button', { name: 'Cerrar inscripción' }).click();
  await confirmarDialogo(page, 'Cerrar inscripción');
  await page.goto(`/torneos/${datos.torneoId}/fixture`);
  await expect(page.getByText('Todavía no hay fixture armado.')).toBeVisible();
  await page.getByRole('button', { name: 'Armar fixture' }).click();
  await confirmarDialogo(page, 'Armar fixture');
  // Se ve una zona por vez: las demás y la llave se eligen arriba.
  await expect(page.getByRole('heading', { name: 'Zona A' })).toBeVisible();
  await page.getByRole('button', { name: 'Zona B' }).click();
  await expect(page.getByRole('heading', { name: 'Zona B' })).toBeVisible();
  await page.getByRole('button', { name: 'Llave' }).click();
  await expect(page.getByRole('heading', { name: 'Llave' })).toBeVisible();
});

interface PartidoApi {
  id: string;
  ronda: string | null;
  pareja1: { jugadores: { nombre: string; apellido: string }[] } | null;
  pareja2: { jugadores: { nombre: string; apellido: string }[] } | null;
  resultado: string | null;
  ganador: number | null;
}

test('3. se cargan los resultados, se juega la llave y se finaliza el torneo', async ({ page }) => {
  await ingresar(page, dueno);
  await page.goto(`/torneos/${datos.torneoId}/fixture`);
  await page.getByRole('button', { name: 'Iniciar torneo' }).click();
  await confirmarDialogo(page, 'Iniciar torneo');
  await expect(page.getByText('En juego')).toBeVisible();

  // Un resultado por la pantalla, como lo haría el dueño al lado de la cancha.
  await page
    .getByRole('button', { name: /^Cargar resultado del partido/ })
    .first()
    .click();
  const juegos = page.getByLabel(/^Set 1, games de/);
  await juegos.nth(0).fill('6');
  await juegos.nth(1).fill('3');
  const juegos2 = page.getByLabel(/^Set 2, games de/);
  await juegos2.nth(0).fill('6');
  await juegos2.nth(1).fill('4');
  await confirmarDialogo(page, 'Guardar resultado');
  await expect(page.getByText('6-3 6-4').first()).toBeVisible();

  // El resto, por la API: gana siempre la pareja 1, hasta que la llave se completa.
  const api = await new Api(page.request).ingresar(dueno);
  for (let vuelta = 0; vuelta < 10; vuelta++) {
    const { partidos } = await api.get<{ partidos: PartidoApi[] }>(
      `/torneos/${datos.torneoId}/fixture`,
    );
    const pendientes = partidos.filter((p) => p.pareja1 && p.pareja2 && !p.resultado);
    if (pendientes.length === 0) break;
    for (const p of pendientes) {
      await api.put(`/partidos/${p.id}/resultado`, {
        tipo: 'NORMAL',
        sets: [
          { games1: 6, games2: 2 },
          { games1: 6, games2: 1 },
        ],
      });
    }
  }
  const { partidos } = await api.get<{ partidos: PartidoApi[] }>(
    `/torneos/${datos.torneoId}/fixture`,
  );
  expect(partidos.every((p) => p.resultado)).toBe(true);
  const final = partidos.find((p) => p.ronda === 'FINAL')!;
  const campeon = (final.ganador === 1 ? final.pareja1 : final.pareja2)!;
  datos.campeon = campeon.jugadores.map((j) => `${j.nombre} ${j.apellido}`);

  // Finaliza: se suman los puntos.
  await page.reload();
  await page.getByRole('button', { name: 'Finalizar torneo' }).click();
  await confirmarDialogo(page, 'Finalizar torneo');
  await expect(page.getByText('Este torneo ya no admite cambios.')).toBeVisible();
  await expect(page.getByText('Finalizado')).toBeVisible();
});

test('4. cualquiera ve las zonas, la llave y el ranking sin ingresar', async ({ page }) => {
  await page.goto(`/t/${datos.codigo}`);
  await expect(page.getByRole('heading', { name: 'Zonas y llave' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Zona A' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Zona B' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Final', exact: true })).toBeVisible();
  await expect(page.getByText('Finalizado.')).toBeVisible();

  // Desde el torneo se llega al circuito: el campeón encabeza el ranking con sus puntos y un título.
  await page.getByRole('link', { name: 'Ver torneos y ranking del circuito' }).click();
  await expect(page).toHaveURL(new RegExp(`/c/${datos.slug}$`));
  await expect(page.getByRole('link', { name: /Torneo Recorrido/ })).toBeVisible();
  // Los primeros van en el podio, con su puesto, sus títulos y sus puntos.
  const podio = page.getByRole('list', { name: /^Podio / });
  for (const nombre of datos.campeon) {
    const tarjeta = podio.getByRole('listitem').filter({ hasText: nombre });
    await expect(tarjeta).toContainText(/^1/);
    await expect(tarjeta).toContainText('1 título');
    await expect(tarjeta).not.toContainText(/(^|\D)0 pts/);
  }
});

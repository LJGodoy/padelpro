import { expect, test } from '@playwright/test';
import { Api, duenoNuevo, ingresar, inscribirPorLink, jugador, torneoAbierto } from './ayudas';

// Recorrido 1: inscripción por el link público, confirmación del dueño y cupo completo (CU-06, CU-07).
test('las parejas se inscriben por el link, el dueño las confirma y la cuarta queda en lista de espera', async ({
  page,
  request,
}) => {
  const dueno = duenoNuevo('inscripcion');
  const api = await new Api(request).registrar(dueno);
  const { torneo } = await torneoAbierto(api, 'Inscripción', 3);

  await page.goto(`/t/${torneo.codigoPublico}`);
  await expect(page.getByText('Quedan 3 lugares')).toBeVisible();

  // Tres parejas se anotan por el link; todavía no ocupan lugar.
  const apellidos = [
    'Alfaro',
    'Benitez',
    'Castro',
    'Duarte',
    'Escobar',
    'Funes',
    'Gimenez',
    'Herrera',
  ];
  for (let i = 0; i < 6; i += 2) {
    await inscribirPorLink(
      page,
      torneo.codigoPublico,
      jugador(apellidos[i]!, 20000001 + i),
      jugador(apellidos[i + 1]!, 20000002 + i),
    );
  }
  await page.goto(`/t/${torneo.codigoPublico}`);
  await expect(page.getByText('Quedan 3 lugares')).toBeVisible();

  // El dueño las confirma desde la lista de inscriptos.
  await ingresar(page, dueno);
  await page.goto(`/torneos/${torneo.id}/inscriptos`);
  await expect(page.getByText(/confirmadas de 3$/)).toHaveText('0 confirmadas de 3');
  for (const par of ['Alfaro y Benitez', 'Castro y Duarte', 'Escobar y Funes']) {
    await page.getByRole('button', { name: `Confirmar a ${par}` }).click();
    await expect(page.getByRole('button', { name: `Desmarcar a ${par}` })).toBeVisible();
  }
  await expect(page.getByText(/confirmadas de 3$/)).toHaveText('3 confirmadas de 3');

  // El link público ya muestra el cupo completo y una cuarta pareja queda en lista de espera.
  await page.goto(`/t/${torneo.codigoPublico}`);
  await expect(
    page.getByText('El cupo está completo: si se anotan, quedan en lista de espera.'),
  ).toBeVisible();
  await inscribirPorLink(
    page,
    torneo.codigoPublico,
    jugador(apellidos[6]!, 20000007),
    jugador(apellidos[7]!, 20000008),
  );
  await expect(page.getByText('Quedaron en lista de espera')).toBeVisible();

  // Y el dueño no puede confirmarla con el cupo lleno.
  await page.goto(`/torneos/${torneo.id}/inscriptos`);
  await page.getByRole('button', { name: 'Confirmar a Gimenez y Herrera' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByText(/confirmadas de 3$/)).toHaveText('3 confirmadas de 3');
});

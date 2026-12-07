import { sesionSchema } from '@padelpro/shared';
import type { Login, Registro } from '@padelpro/shared';
import { fijarSesion, pedir } from '../../api/cliente';

async function abrirSesion(ruta: string, datos: unknown) {
  fijarSesion(sesionSchema.parse(await pedir(ruta, 'POST', datos)));
}

export const registrar = (datos: Registro) => abrirSesion('/auth/registro', datos);
export const iniciarSesion = (datos: Login) => abrirSesion('/auth/login', datos);

export async function cerrarSesion() {
  // Aunque falle el pedido, en este navegador la sesión se descarta.
  try {
    await pedir('/auth/logout', 'POST');
  } finally {
    fijarSesion(null);
  }
}

export const entrarALaDemo = () => abrirSesion('/demo', undefined);

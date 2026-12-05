import { fijarSesion, pedir } from '../../api/cliente';
import { sesionSchema } from './esquemas';
import type { DatosLogin, DatosRegistro, DatosRecuperar } from './esquemas';

async function abrirSesion(ruta: string, datos: unknown) {
  fijarSesion(sesionSchema.parse(await pedir(ruta, 'POST', datos)));
}

export const registrar = (datos: DatosRegistro) => abrirSesion('/auth/registro', datos);
export const iniciarSesion = (datos: DatosLogin) => abrirSesion('/auth/login', datos);
export const pedirRecuperacion = (datos: DatosRecuperar) => pedir('/auth/recuperar', 'POST', datos);
export const restablecerPassword = (token: string, password: string) =>
  pedir('/auth/restablecer', 'POST', { token, password });

export async function cerrarSesion() {
  // Aunque falle el pedido, en este navegador la sesión se descarta.
  try {
    await pedir('/auth/logout', 'POST');
  } finally {
    fijarSesion(null);
  }
}

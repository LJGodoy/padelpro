import { z } from 'zod';

// shortcut: copia de shared/auth con mensajes en español; el dist CommonJS de shared no se importa como valor desde Vite. Unificar cuando shared compile a ESM.
const email = z
  .string()
  .trim()
  .min(1, 'Ingresá tu mail.')
  .email('Ingresá un mail válido, por ejemplo nombre@correo.com.');

const passwordNueva = z
  .string()
  .min(8, 'La contraseña tiene que tener al menos 8 caracteres.')
  .max(100, 'La contraseña puede tener hasta 100 caracteres.');

const nombre = (que: string) =>
  z
    .string()
    .trim()
    .min(1, `Ingresá tu ${que}.`)
    .max(100, `Tu ${que} puede tener hasta 100 caracteres.`);

export const registroSchema = z.object({
  nombre: nombre('nombre'),
  apellido: nombre('apellido'),
  email,
  password: passwordNueva,
});
export type DatosRegistro = z.infer<typeof registroSchema>;

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Ingresá tu contraseña.'),
});
export type DatosLogin = z.infer<typeof loginSchema>;

export const recuperarSchema = z.object({ email });
export type DatosRecuperar = z.infer<typeof recuperarSchema>;

export const restablecerSchema = z.object({ password: passwordNueva });
export type DatosRestablecer = z.infer<typeof restablecerSchema>;

export const usuarioSchema = z.object({
  id: z.string(),
  rol: z.enum(['DUENO', 'ADMIN']),
  nombre: z.string(),
  apellido: z.string(),
  email: z.string(),
  telefono: z.string().nullable(),
});
export type Usuario = z.infer<typeof usuarioSchema>;

export const sesionSchema = z.object({ accessToken: z.string(), usuario: usuarioSchema });
export type Sesion = z.infer<typeof sesionSchema>;

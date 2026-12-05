import { z } from 'zod';

// Pedidos y respuestas de /auth (docs/openapi.yaml). Los usan la API para validar y la web para sus formularios.
const email = z.string().trim().email('Ingresá un mail válido.');
const passwordNueva = z.string().min(8).max(100);

export const registroSchema = z.object({
  nombre: z.string().trim().min(1).max(100),
  apellido: z.string().trim().min(1).max(100),
  email,
  password: passwordNueva,
});
export type Registro = z.infer<typeof registroSchema>;

export const loginSchema = z.object({ email, password: z.string().min(1) });
export type Login = z.infer<typeof loginSchema>;

export const recuperarSchema = z.object({ email });
export type Recuperar = z.infer<typeof recuperarSchema>;

export const restablecerSchema = z.object({ token: z.string().min(1), password: passwordNueva });
export type Restablecer = z.infer<typeof restablecerSchema>;

export const usuarioSchema = z.object({
  id: z.string().uuid(),
  rol: z.enum(['DUENO', 'ADMIN']),
  nombre: z.string(),
  apellido: z.string(),
  email: z.string().email(),
  telefono: z.string().nullable(),
});
export type Usuario = z.infer<typeof usuarioSchema>;

export const sesionSchema = z.object({ accessToken: z.string(), usuario: usuarioSchema });
export type Sesion = z.infer<typeof sesionSchema>;

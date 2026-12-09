import { z } from 'zod';

export const respuestaSaludSchema = z.object({ estado: z.literal('ok') });
export type RespuestaSalud = z.infer<typeof respuestaSaludSchema>;

export * from './auth';
export * from './circuitos';
export * from './errores';
export * from './fixture';
export * from './fechas';
export * from './inscripcion';
export * from './jugadores';
export * from './parejas';
export * from './ranking';
export * from './torneos';
export * from './validacion';
// Los esquemas de la API usan este z: así api y shared comparten una sola copia de Zod.
export { z } from 'zod';

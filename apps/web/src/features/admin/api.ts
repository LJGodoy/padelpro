import { cuentaDuenoSchema, paginaDe } from '@padelpro/shared';
import { pedir } from '../../api/cliente';

export type { CuentaDueno } from '@padelpro/shared';

export const TAMANO_PAGINA = 20;

export const listarDuenos = async (page: number) =>
  paginaDe(cuentaDuenoSchema).parse(
    await pedir(`/admin/duenos?page=${page}&pageSize=${TAMANO_PAGINA}`),
  );
export const cambiarSuspension = async (id: string, suspendida: boolean) =>
  cuentaDuenoSchema.parse(await pedir(`/admin/duenos/${id}/suspension`, 'PUT', { suspendida }));

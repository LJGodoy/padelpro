import { Injectable, type PipeTransform } from '@nestjs/common';
import { detallesDeZod, mensajesZod, type z } from '@padelpro/shared';

import { ErrorApi } from './error-api';

export function validar<T extends z.ZodTypeAny>(esquema: T, datos: unknown): z.infer<T> {
  const resultado = esquema.safeParse(datos, { errorMap: mensajesZod });
  if (!resultado.success) {
    throw new ErrorApi(
      'VALIDACION',
      'Hay datos que faltan o no son válidos.',
      detallesDeZod(resultado.error),
    );
  }
  return resultado.data;
}

// Parámetro de ruta con formato fijo (código de torneo, slug): si no lo cumple no puede existir, así que es 404 (EC-22).
export const pipeRuta = (formato: RegExp, que: string): PipeTransform<unknown, string> => ({
  transform(valor: unknown): string {
    if (typeof valor === 'string' && formato.test(valor)) return valor;
    throw new ErrorApi('NO_ENCONTRADO', `No encontramos ${que}.`);
  },
});

// Uso: @Body(new PipeZod(esquema)). Vale tambien para @Query y @Param (EC-22).
@Injectable()
export class PipeZod<T extends z.ZodTypeAny> implements PipeTransform<unknown, z.infer<T>> {
  constructor(private readonly esquema: T) {}

  transform(valor: unknown): z.infer<T> {
    return validar(this.esquema, valor);
  }
}

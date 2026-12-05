import { z } from 'zod';
import type { DetalleError } from './errores';

// Mensajes en espanol para el detalle por campo (EC-16). Respeta los mensajes propios de cada esquema.
export const mensajesZod: z.ZodErrorMap = (issue, ctx) => {
  if (issue.message) return { message: issue.message };
  switch (issue.code) {
    case z.ZodIssueCode.invalid_type:
      return {
        message:
          issue.received === 'undefined' ? 'Es obligatorio.' : 'El dato no es del tipo esperado.',
      };
    case z.ZodIssueCode.too_small:
      // Un texto o lista con mínimo 1 es un campo obligatorio, no "al menos 1 caracteres".
      if (issue.minimum === 1 && (issue.type === 'string' || issue.type === 'array')) {
        return { message: 'Es obligatorio.' };
      }
      return {
        message:
          issue.type === 'string' || issue.type === 'array'
            ? `Tiene que tener al menos ${issue.minimum} ${issue.type === 'string' ? 'caracteres' : 'elementos'}.`
            : `Tiene que ser como mínimo ${issue.minimum}.`,
      };
    case z.ZodIssueCode.too_big:
      return {
        message:
          issue.type === 'string' || issue.type === 'array'
            ? `Tiene que tener como máximo ${issue.maximum} ${issue.type === 'string' ? 'caracteres' : 'elementos'}.`
            : `Tiene que ser como máximo ${issue.maximum}.`,
      };
    case z.ZodIssueCode.invalid_string:
    case z.ZodIssueCode.invalid_enum_value:
    case z.ZodIssueCode.invalid_literal:
      return { message: 'El valor no es válido.' };
    default:
      return {
        message: ctx.defaultError === 'Required' ? 'Es obligatorio.' : 'El dato no es válido.',
      };
  }
};

export function detallesDeZod(error: z.ZodError): DetalleError[] {
  return error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
}

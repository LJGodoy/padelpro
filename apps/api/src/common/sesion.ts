import { createParamDecorator, SetMetadata, type ExecutionContext } from '@nestjs/common';
import type { Usuario } from '@padelpro/shared';

// Lo que deja la guardia de sesión (modules/auth) en la petición después de validar la credencial.
export type UsuarioSesion = Pick<Usuario, 'id' | 'rol'>;

export const CLAVE_PUBLICA = 'ruta-publica';

// Toda ruta exige sesión salvo las marcadas con @Publica() (en el controlador o en el método).
export const Publica = (): MethodDecorator & ClassDecorator => SetMetadata(CLAVE_PUBLICA, true);

// Uso (EC-25, ADR-09): listar(@UsuarioActual() usuario: UsuarioSesion) y filtrar por usuario.id.
export const UsuarioActual = createParamDecorator(
  (_dato: unknown, ctx: ExecutionContext): UsuarioSesion =>
    ctx.switchToHttp().getRequest<{ usuario: UsuarioSesion }>().usuario,
);

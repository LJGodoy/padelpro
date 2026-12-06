import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ErrorApi } from '../../common/error-api';
import { CLAVE_PUBLICA, CLAVE_SOLO_ADMIN, type UsuarioSesion } from '../../common/sesion';
import { AuthService } from './auth.service';

interface PeticionConSesion {
  headers: { authorization?: string };
  usuario?: UsuarioSesion;
}

// Guardia global: toda ruta pide "Authorization: Bearer <credencial>" salvo las marcadas con @Publica().
@Injectable()
export class GuardiaSesion implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auth: AuthService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const marca = (clave: string): boolean | undefined =>
      this.reflector.getAllAndOverride<boolean | undefined>(clave, [
        ctx.getHandler(),
        ctx.getClass(),
      ]);
    if (marca(CLAVE_PUBLICA)) return true;
    const req = ctx.switchToHttp().getRequest<PeticionConSesion>();
    const [tipo, token] = (req.headers.authorization ?? '').split(' ');
    if (tipo !== 'Bearer' || !token) {
      throw new ErrorApi('NO_AUTENTICADO', 'Tenés que ingresar para ver esto.');
    }
    req.usuario = await this.auth.leerCredencial(token);
    if (marca(CLAVE_SOLO_ADMIN) && req.usuario.rol !== 'ADMIN') {
      throw new ErrorApi('SIN_PERMISO', 'Esta operación es solo para el administrador general.');
    }
    return true;
  }
}

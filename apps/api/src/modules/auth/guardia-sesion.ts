import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ErrorApi } from '../../common/error-api';
import { CLAVE_PUBLICA, type UsuarioSesion } from '../../common/sesion';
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
    const publica = this.reflector.getAllAndOverride<boolean | undefined>(CLAVE_PUBLICA, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (publica) return true;
    const req = ctx.switchToHttp().getRequest<PeticionConSesion>();
    const [tipo, token] = (req.headers.authorization ?? '').split(' ');
    if (tipo !== 'Bearer' || !token) {
      throw new ErrorApi('NO_AUTENTICADO', 'Tenés que ingresar para ver esto.');
    }
    req.usuario = await this.auth.leerCredencial(token);
    return true;
  }
}

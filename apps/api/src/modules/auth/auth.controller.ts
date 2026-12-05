import { Body, Controller, HttpCode, Post, Req, Res } from '@nestjs/common';
import {
  loginSchema,
  recuperarSchema,
  registroSchema,
  restablecerSchema,
  type Login,
  type Recuperar,
  type Registro,
  type Restablecer,
  type Sesion,
} from '@padelpro/shared';
import { ipDelVisitante } from '../../common/ip-visitante';
import { Publica } from '../../common/sesion';
import { PipeZod } from '../../common/validacion';
import { AuthService, DURACION_COOKIE_MS, type SesionAbierta } from './auth.service';

// Tipos mínimos de express, como en filtro-errores.ts.
interface Peticion {
  headers: Record<string, string | string[] | undefined>;
  socket: { remoteAddress?: string };
  cookies?: Record<string, string | undefined>;
}
interface OpcionesCookie {
  httpOnly: boolean;
  secure: boolean;
  sameSite: 'strict';
  path: string;
  maxAge?: number;
}
interface Respuesta {
  cookie(nombre: string, valor: string, opciones: OpcionesCookie): void;
  clearCookie(nombre: string, opciones: OpcionesCookie): void;
}

// Nombre de openapi.yaml. La web llama a la API por su mismo dominio (rewrite de Vercel), así que
// SameSite estricto no corta la cookie. Secure solo en Vercel: en local la API corre en http.
const COOKIE = 'refresh_token';
const opcionesCookie = (): OpcionesCookie => ({
  httpOnly: true,
  secure: process.env.VERCEL === '1',
  sameSite: 'strict',
  path: '/api/v1/auth',
});

@Publica()
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('registro')
  async registrar(
    @Body(new PipeZod(registroSchema)) datos: Registro,
    @Req() req: Peticion,
    @Res({ passthrough: true }) res: Respuesta,
  ): Promise<Sesion> {
    return entregar(res, await this.auth.registrar(datos, ipDelVisitante(req)));
  }

  @Post('login')
  @HttpCode(200)
  async ingresar(
    @Body(new PipeZod(loginSchema)) datos: Login,
    @Req() req: Peticion,
    @Res({ passthrough: true }) res: Respuesta,
  ): Promise<Sesion> {
    return entregar(res, await this.auth.ingresar(datos, ipDelVisitante(req)));
  }

  @Post('refresh')
  @HttpCode(200)
  async renovar(@Req() req: Peticion, @Res({ passthrough: true }) res: Respuesta): Promise<Sesion> {
    return entregar(res, await this.auth.renovar(req.cookies?.[COOKIE]));
  }

  @Post('logout')
  @HttpCode(204)
  async cerrar(@Req() req: Peticion, @Res({ passthrough: true }) res: Respuesta): Promise<void> {
    await this.auth.cerrar(req.cookies?.[COOKIE]);
    res.clearCookie(COOKIE, opcionesCookie());
  }

  @Post('recuperar')
  @HttpCode(204)
  async pedirRecuperacion(
    @Body(new PipeZod(recuperarSchema)) datos: Recuperar,
    @Req() req: Peticion,
  ): Promise<void> {
    await this.auth.pedirRecuperacion(datos.email, ipDelVisitante(req));
  }

  @Post('restablecer')
  @HttpCode(204)
  async restablecer(@Body(new PipeZod(restablecerSchema)) datos: Restablecer): Promise<void> {
    await this.auth.restablecer(datos);
  }
}

function entregar(res: Respuesta, { sesion, cookie }: SesionAbierta): Sesion {
  res.cookie(COOKIE, cookie, { ...opcionesCookie(), maxAge: DURACION_COOKIE_MS });
  return sesion;
}

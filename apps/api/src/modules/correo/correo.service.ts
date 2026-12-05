import { Injectable, Logger } from '@nestjs/common';

const URL_TOKEN = 'https://oauth2.googleapis.com/token';
const URL_ENVIO = 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send';
const ASUNTO = 'Elegí una contraseña nueva para PadelPro';
// Margen para no usar un token que vence en pleno envío.
const MARGEN_MS = 60_000;

const b64 = (texto: string) => Buffer.from(texto, 'utf8').toString('base64');

// Contrato que usan los demás módulos (EC-15). Todo lo de Gmail vive en este archivo (ADR-07).
@Injectable()
export class CorreoService {
  private readonly logger = new Logger(CorreoService.name);
  private token?: { valor: string; venceEn: number };

  async enviarRecuperacion(destino: string, enlace: string): Promise<void> {
    const { GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN, MAIL_FROM } = process.env;
    if (!GMAIL_CLIENT_ID || !GMAIL_CLIENT_SECRET || !GMAIL_REFRESH_TOKEN || !MAIL_FROM) {
      if (process.env.VERCEL === '1') throw new Error('Faltan las variables de Gmail');
      this.logger.log('Sin credenciales de Gmail: se habría enviado un mail de recuperación');
      return;
    }
    // Evita inyectar encabezados por un destino con saltos de línea.
    if (/[\r\n<>]/.test(destino)) throw new Error('Destino de correo inválido');

    const acceso = await this.obtenerToken(
      GMAIL_CLIENT_ID,
      GMAIL_CLIENT_SECRET,
      GMAIL_REFRESH_TOKEN,
    );
    const respuesta = await fetch(URL_ENVIO, {
      method: 'POST',
      headers: { Authorization: `Bearer ${acceso}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ raw: this.armarMensaje(MAIL_FROM, destino, enlace) }),
    });
    if (!respuesta.ok) throw new Error(`Gmail rechazó el envío (status ${respuesta.status})`);
  }

  private async obtenerToken(id: string, secreto: string, refresco: string): Promise<string> {
    if (this.token && this.token.venceEn - MARGEN_MS > Date.now()) return this.token.valor;
    const respuesta = await fetch(URL_TOKEN, {
      method: 'POST',
      body: new URLSearchParams({
        client_id: id,
        client_secret: secreto,
        refresh_token: refresco,
        grant_type: 'refresh_token',
      }),
    });
    if (!respuesta.ok)
      throw new Error(`Google rechazó el token de acceso (status ${respuesta.status})`);
    const datos = (await respuesta.json()) as { access_token: string; expires_in: number };
    this.token = { valor: datos.access_token, venceEn: Date.now() + datos.expires_in * 1000 };
    return datos.access_token;
  }

  private armarMensaje(remitente: string, destino: string, enlace: string): string {
    const cuerpo = [
      'Hola,',
      '',
      'Pediste cambiar tu contraseña de PadelPro. Entrá a este enlace para elegir una contraseña nueva:',
      '',
      enlace,
      '',
      'El enlace vence en 1 hora y sirve una sola vez.',
      '',
      'Si no lo pediste vos, ignorá este mail: tu contraseña actual no se modifica.',
      '',
    ].join('\r\n');
    const lineas =
      b64(cuerpo)
        .match(/.{1,76}/g)
        ?.join('\r\n') ?? '';
    const mime = [
      `From: ${remitente}`,
      `To: ${destino}`,
      `Subject: =?UTF-8?B?${b64(ASUNTO)}?=`,
      'MIME-Version: 1.0',
      'Content-Type: text/plain; charset=UTF-8',
      'Content-Transfer-Encoding: base64',
      '',
      lineas,
    ].join('\r\n');
    return Buffer.from(mime, 'utf8').toString('base64url');
  }
}

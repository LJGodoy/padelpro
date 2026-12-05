import { createHmac } from 'node:crypto';
import { ErrorApi } from './error-api';
import type { PrismaService } from './prisma.service';

export interface Limite {
  maximo: number;
  ventanaMs: number;
}

// ADR-10: intentos por operación y visitante, contados en PostgreSQL (tabla intentos).
// shortcut: ventana fija, así que en el cambio de ventana un visitante puede hacer hasta el doble; y las filas
// vencidas no se borran. Cambiar si el límite hay que cumplirlo al pie de la letra o la tabla molesta.
export class LimiteIntentos {
  constructor(
    private readonly prisma: PrismaService,
    private readonly secreto: string,
  ) {
    if (!secreto)
      throw new Error('Falta JWT_ACCESS_SECRET: hace falta para el límite de intentos.');
  }

  // Cuenta el intento y falla con DEMASIADAS_PETICIONES si el visitante ya superó el límite.
  async registrar(
    operacion: string,
    ip: string,
    limite: Limite,
    ahora = new Date(),
  ): Promise<void> {
    const ventana = new Date(Math.floor(ahora.getTime() / limite.ventanaMs) * limite.ventanaMs);
    // HMAC y no un hash simple: las IPv4 son solo 2^32 y un hash sin clave se invierte probándolas todas.
    const huella = createHmac('sha256', this.secreto).update(`intentos:${ip}`).digest('hex');
    const clave = `${operacion}:${huella}`;
    // Un solo INSERT ... ON CONFLICT: el incremento es atómico aunque lleguen pedidos a la vez.
    const filas = await this.prisma.$queryRaw<{ cantidad: number }[]>`
      INSERT INTO intentos (clave, ventana, cantidad) VALUES (${clave}, ${ventana}, 1)
      ON CONFLICT (clave, ventana) DO UPDATE SET cantidad = intentos.cantidad + 1
      RETURNING cantidad`;
    if (filas[0].cantidad > limite.maximo) {
      throw new ErrorApi(
        'DEMASIADAS_PETICIONES',
        'Hiciste demasiados intentos. Esperá un rato y probá de nuevo.',
      );
    }
  }
}

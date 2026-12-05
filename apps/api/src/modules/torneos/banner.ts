import type { Readable } from 'node:stream';

// Ancho de un JPEG leído de su marcador SOF, o null si el contenido no es un JPEG.
// No mira la extensión ni el content-type: solo los bytes (ADR-16).
export function anchoJpeg(b: Uint8Array): number | null {
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return null; // SOI
  let i = 2;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xff) return null;
    const marcador = b[i + 1];
    if (marcador === 0xff) {
      i++; // relleno entre segmentos
      continue;
    }
    if (marcador === 0xd9 || marcador === 0xda) return null; // fin o datos de imagen antes del SOF
    const largo = (b[i + 2] << 8) | b[i + 3];
    if (largo < 2) return null;
    // SOF0 a SOF15, salvo DHT (C4), JPG (C8) y DAC (CC), que comparten el rango.
    if (marcador >= 0xc0 && marcador <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marcador)) {
      if (largo < 8 || i + 9 > b.length) return null;
      const alto = (b[i + 5] << 8) | b[i + 6];
      const ancho = (b[i + 7] << 8) | b[i + 8];
      return alto > 0 && ancho > 0 ? ancho : null;
    }
    i += 2 + largo;
  }
  return null;
}

// Lee el cuerpo crudo. Si pasa el límite responde null sin esperar el resto, que Node descarta.
export function leerCuerpo(req: Readable, limite: number): Promise<Buffer | null> {
  // Un cuerpo JSON o de formulario ya lo consumió el parser de Nest: queda vacío y se rechaza.
  if (req.readableEnded) return Promise.resolve(Buffer.alloc(0));
  return new Promise((resolve, reject) => {
    const partes: Buffer[] = [];
    let total = 0;
    req.on('data', (parte: Buffer) => {
      total += parte.length;
      if (total > limite) resolve(null);
      else partes.push(parte);
    });
    req.on('end', () => resolve(total > limite ? null : Buffer.concat(partes)));
    req.on('error', reject);
  });
}

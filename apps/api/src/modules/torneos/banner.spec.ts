import { Readable } from 'node:stream';
import { jpegDePrueba, pngDePrueba } from '../../../test/jpeg-de-prueba';
import { anchoJpeg, leerCuerpo } from './banner';

describe('anchoJpeg (ADR-16)', () => {
  it('lee el ancho del SOF salteando los segmentos anteriores', () => {
    expect(anchoJpeg(jpegDePrueba(1080, 600))).toBe(1080);
    expect(anchoJpeg(jpegDePrueba(1081))).toBe(1081);
  });

  it('lee un SOF progresivo (C2) y saltea bytes de relleno', () => {
    const b = jpegDePrueba(800);
    b[21] = 0xc2; // el SOF0 empieza en el byte 20
    const conRelleno = Buffer.concat([b.subarray(0, 20), Buffer.from([0xff]), b.subarray(20)]);
    expect(anchoJpeg(conRelleno)).toBe(800);
  });

  it('rechaza lo que no es JPEG, un JPEG cortado y uno sin SOF', () => {
    expect(anchoJpeg(pngDePrueba())).toBeNull();
    expect(anchoJpeg(Buffer.alloc(0))).toBeNull();
    expect(anchoJpeg(jpegDePrueba(800).subarray(0, 25))).toBeNull();
    const sinSof = jpegDePrueba(800);
    sinSof[21] = 0xe1; // el SOF pasa a ser un APP1
    expect(anchoJpeg(sinSof)).toBeNull();
    expect(anchoJpeg(jpegDePrueba(0))).toBeNull();
  });
});

describe('leerCuerpo', () => {
  it('devuelve los bytes hasta el límite y null si lo pasa', async () => {
    const partes = [Buffer.alloc(300, 1), Buffer.alloc(300, 2)];
    expect(await leerCuerpo(Readable.from(partes), 600)).toEqual(Buffer.concat(partes));
    expect(await leerCuerpo(Readable.from(partes), 599)).toBeNull();
  });
});

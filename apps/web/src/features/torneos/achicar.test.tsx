import { afterEach, expect, it, vi } from 'vitest';
import { BANNER_ANCHO_MAXIMO, BANNER_BYTES_MAXIMO } from '@padelpro/shared';
import { ErrorApi } from '../../api/cliente';
import { achicarBanner, dimensionesBanner, elegirCalidad } from './achicar';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const conPeso = (bytes: number) => new Blob([new Uint8Array(bytes)], { type: 'image/jpeg' });

it('dimensionesBanner: achica a 1080 de ancho con la misma proporción y no agranda', () => {
  expect(dimensionesBanner(2160, 1080)).toEqual({ ancho: BANNER_ANCHO_MAXIMO, alto: 540 });
  expect(dimensionesBanner(4000, 3000)).toEqual({ ancho: 1080, alto: 810 });
  expect(dimensionesBanner(800, 600)).toEqual({ ancho: 800, alto: 600 });
  expect(dimensionesBanner(1080, 600)).toEqual({ ancho: 1080, alto: 600 });
});

it('elegirCalidad: baja la calidad de a pasos hasta que entra en el máximo', async () => {
  // Cuanto menor la calidad, menos pesa.
  const codificar = vi.fn((calidad: number) =>
    Promise.resolve(conPeso(Math.round(calidad * 1_000_000))),
  );
  const imagen = await elegirCalidad(codificar);
  expect(imagen.size).toBeLessThanOrEqual(BANNER_BYTES_MAXIMO);
  // 0,92 / 0,85 / 0,78 / 0,7 / 0,6 pesan de más; 0,5 entra justo en 500 KB.
  expect(codificar.mock.calls.map(([c]) => c)).toEqual([0.92, 0.85, 0.78, 0.7, 0.6, 0.5]);
});

it('elegirCalidad: si la primera ya entra, no insiste', async () => {
  const codificar = vi.fn(() => Promise.resolve(conPeso(1000)));
  await elegirCalidad(codificar);
  expect(codificar).toHaveBeenCalledTimes(1);
});

it('elegirCalidad: avisa si ni con la calidad mínima entra, o si no se pudo codificar', async () => {
  await expect(elegirCalidad(() => Promise.resolve(conPeso(600_000)))).rejects.toThrow(
    /más de 500 KB/,
  );
  await expect(elegirCalidad(() => Promise.resolve(null))).rejects.toBeInstanceOf(ErrorApi);
});

function simularNavegador(ancho: number, alto: number, pesoPorCalidad = () => 1000) {
  const dibujar = vi.fn();
  const fondo = vi.fn();
  vi.stubGlobal(
    'createImageBitmap',
    vi.fn(() => Promise.resolve({ width: ancho, height: alto, close: vi.fn() })),
  );
  // jsdom no dibuja: el lienzo se simula.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    fillRect: fondo,
    drawImage: dibujar,
  } as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb, tipo) =>
    cb(new Blob([new Uint8Array(pesoPorCalidad())], { type: tipo })),
  );
  return { dibujar, fondo };
}

it('achicarBanner: dibuja la imagen a 1080 de ancho y devuelve un JPEG', async () => {
  const { dibujar } = simularNavegador(3240, 1620);
  const imagen = await achicarBanner(new File(['x'], 'portada.png', { type: 'image/png' }));
  expect(imagen.type).toBe('image/jpeg');
  expect(dibujar).toHaveBeenCalledWith(expect.anything(), 0, 0, 1080, 540);
});

it('achicarBanner: rechaza lo que no es una imagen o no se puede leer', async () => {
  simularNavegador(100, 100);
  await expect(
    achicarBanner(new File(['x'], 'datos.pdf', { type: 'application/pdf' })),
  ).rejects.toThrow('El archivo tiene que ser una imagen.');
  vi.stubGlobal('createImageBitmap', () => Promise.reject(new Error('corrupta')));
  await expect(achicarBanner(new File(['x'], 'rota.png', { type: 'image/png' }))).rejects.toThrow(
    /No pudimos leer la imagen/,
  );
});

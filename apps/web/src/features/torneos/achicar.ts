import { BANNER_ANCHO_MAXIMO, BANNER_BYTES_MAXIMO } from '@padelpro/shared';
import { ErrorApi } from '../../api/cliente';

// ADR-16: el navegador achica el banner antes de subirlo.
const CALIDADES = [0.92, 0.85, 0.78, 0.7, 0.6, 0.5, 0.4, 0.3];

const falla = (mensaje: string) => new ErrorApi('VALIDACION', mensaje);

/** Tamaño final: nunca más ancho que el máximo, con la misma proporción. */
export function dimensionesBanner(ancho: number, alto: number) {
  if (ancho <= BANNER_ANCHO_MAXIMO) return { ancho, alto };
  return { ancho: BANNER_ANCHO_MAXIMO, alto: Math.round((alto * BANNER_ANCHO_MAXIMO) / ancho) };
}

/** Baja la calidad de a pasos hasta que el JPEG entra en el máximo. `codificar` es toBlob en el navegador. */
export async function elegirCalidad(
  codificar: (calidad: number) => Promise<Blob | null>,
  maximo = BANNER_BYTES_MAXIMO,
): Promise<Blob> {
  for (const calidad of CALIDADES) {
    const imagen = await codificar(calidad);
    if (!imagen) throw falla('No pudimos convertir la imagen a JPEG. Probá con otra.');
    if (imagen.size <= maximo) return imagen;
  }
  // shortcut: no se reduce el tamaño si la calidad mínima no alcanza; a 1080 px de ancho casi no pasa.
  throw falla('La imagen sigue pesando más de 500 KB aunque la achicamos. Probá con otra.');
}

export async function achicarBanner(archivo: File): Promise<Blob> {
  if (!archivo.type.startsWith('image/')) throw falla('El archivo tiene que ser una imagen.');
  let origen: ImageBitmap;
  try {
    origen = await createImageBitmap(archivo);
  } catch {
    throw falla('No pudimos leer la imagen. Probá con un archivo JPG o PNG.');
  }
  const { ancho, alto } = dimensionesBanner(origen.width, origen.height);
  const lienzo = document.createElement('canvas');
  lienzo.width = ancho;
  lienzo.height = alto;
  const contexto = lienzo.getContext('2d');
  if (!contexto) throw falla('Tu navegador no puede achicar imágenes. Probá desde otro.');
  // Un PNG con transparencia saldría negro en JPEG: se pinta fondo blanco antes.
  contexto.fillStyle = '#fff';
  contexto.fillRect(0, 0, ancho, alto);
  contexto.drawImage(origen, 0, 0, ancho, alto);
  origen.close();
  return elegirCalidad(
    (calidad) => new Promise((resolver) => lienzo.toBlob(resolver, 'image/jpeg', calidad)),
  );
}

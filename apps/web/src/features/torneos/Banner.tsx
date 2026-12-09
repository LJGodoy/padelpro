import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { BANNER_ANCHO_MAXIMO } from '@padelpro/shared';
import type { Torneo } from '@padelpro/shared';
import { ErrorApi } from '../../api/cliente';
import { Boton } from '../../components/Boton';
import { Dialogo } from '../../components/Dialogo';
import { AvisoError } from '../cuentas/formulario';
import { quitarBanner, subirBanner } from './api';
import { achicarBanner } from './achicar';

const noSePudo = (m: string) => new ErrorApi('ERROR_INTERNO', m);

/** ADR-16: se elige la imagen, el navegador la achica a JPEG y recién ahí se sube. */
export function Banner({ torneo, deshabilitado }: { torneo: Torneo; deshabilitado: boolean }) {
  const cliente = useQueryClient();
  const entrada = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<ErrorApi | null>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [quitando, setQuitando] = useState(false);
  const tiene = torneo.bannerId !== null;

  const elegir = async (e: ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0];
    e.target.value = ''; // para poder elegir la misma imagen otra vez
    if (!archivo) return;
    setError(null);
    setSubiendo(true);
    try {
      const imagen = await achicarBanner(archivo);
      cliente.setQueryData(['torneo', torneo.id], await subirBanner(torneo.id, imagen));
    } catch (e) {
      setError(e instanceof ErrorApi ? e : noSePudo('No pudimos subir el banner. Probá de nuevo.'));
    } finally {
      setSubiendo(false);
    }
  };

  const quitar = async () => {
    setError(null);
    setQuitando(true);
    try {
      await quitarBanner(torneo.id);
      await cliente.invalidateQueries({ queryKey: ['torneo', torneo.id] });
    } catch (e) {
      setError(
        e instanceof ErrorApi ? e : noSePudo('No pudimos quitar el banner. Probá de nuevo.'),
      );
    } finally {
      setQuitando(false);
      setConfirmando(false);
    }
  };

  const ocupado = deshabilitado || subiendo || quitando;
  return (
    <section aria-labelledby="titulo-banner" className="rounded-lg border border-regla bg-hoja p-4">
      <h2 id="titulo-banner" className="rotulo border-b-2 border-tinta pb-1.5">
        Banner
      </h2>
      <div className="mt-3 flex aspect-[16/7] items-center justify-center overflow-hidden rounded-md border border-regla bg-papel">
        {tiene ? (
          <img
            src={`/api/v1/publico/banners/${torneo.bannerId}`}
            alt="Vista previa del banner"
            className="size-full object-cover"
          />
        ) : (
          <span
            aria-hidden="true"
            className="rotulo border border-dashed border-tinta-2 px-3 py-1.5 text-tinta-2"
          >
            Sin imagen
          </span>
        )}
      </div>
      <p className="mt-3" role="status">
        {subiendo
          ? 'Achicando y subiendo la imagen…'
          : tiene
            ? 'Este torneo tiene un banner cargado.'
            : 'Este torneo todavía no tiene banner.'}
      </p>
      <p className="mb-3 text-aclaracion text-tinta-2">
        Se achica acá, en tu navegador, a {BANNER_ANCHO_MAXIMO} píxeles de ancho como máximo y se
        convierte a JPEG de hasta 500 KB. Lo podés cambiar o quitar cuando quieras.
      </p>
      <AvisoError error={error} />
      <input
        ref={entrada}
        type="file"
        accept="image/*"
        aria-label="Imagen del banner"
        className="hidden"
        onChange={(e) => void elegir(e)}
      />
      <div className="grid gap-2.5">
        <Boton variante="secundario" disabled={ocupado} onClick={() => entrada.current?.click()}>
          {tiene ? 'Cambiar imagen' : 'Elegir imagen'}
        </Boton>
        {tiene && (
          <Boton variante="secundario" disabled={ocupado} onClick={() => setConfirmando(true)}>
            Quitar banner
          </Boton>
        )}
      </div>
      <Dialogo
        abierto={confirmando}
        titulo="¿Quitar el banner?"
        textoConfirmar="Quitar banner"
        enviando={quitando}
        onConfirmar={() => void quitar()}
        onCancelar={() => setConfirmando(false)}
      >
        Se borra la imagen y la portada del torneo vuelve a mostrar el dibujo de la paleta. Después
        podés subir otra.
      </Dialogo>
    </section>
  );
}

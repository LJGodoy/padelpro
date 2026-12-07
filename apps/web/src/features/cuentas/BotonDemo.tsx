import { useState } from 'react';
import { useNavigate } from 'react-router';
import { ErrorApi } from '../../api/cliente';
import { Boton } from '../../components/Boton';
import { entrarALaDemo } from './api';
import { AvisoError } from './formulario';

/** "Probar la demo": crea la cuenta de ejemplo, abre la sesión y va al panel. */
export function BotonDemo() {
  const navegar = useNavigate();
  const [creando, setCreando] = useState(false);
  const [error, setError] = useState<ErrorApi | null>(null);

  async function entrar() {
    setCreando(true);
    setError(null);
    try {
      await entrarALaDemo();
      void navegar('/panel', { replace: true });
    } catch (e) {
      setError(
        e instanceof ErrorApi
          ? e
          : new ErrorApi(
              'ERROR_INTERNO',
              'No pudimos preparar la demo. Probá de nuevo en unos minutos.',
            ),
      );
      setCreando(false);
    }
  }

  return (
    <>
      <AvisoError error={error} />
      <Boton
        variante="secundario"
        className="border-dashed"
        disabled={creando}
        aria-busy={creando || undefined}
        onClick={() => void entrar()}
      >
        {creando ? 'Preparando la demo…' : 'Probar la demo'}
      </Boton>
    </>
  );
}

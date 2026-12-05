import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Boton } from '../../components/Boton';
import { Campo } from '../../components/Campo';
import type { ErrorApi } from '../../api/cliente';
import { pedirRecuperacion } from './api';
import { recuperarSchema } from './esquemas';
import type { DatosRecuperar } from './esquemas';
import { AvisoError, Enlace, Pantalla, errorDeEnvio } from './formulario';

export function Recuperar() {
  const [enviado, setEnviado] = useState(false);
  const [error, setErrorApi] = useState<ErrorApi | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<DatosRecuperar>({ resolver: zodResolver(recuperarSchema) });

  const enviar = handleSubmit(async (datos) => {
    setErrorApi(null);
    try {
      await pedirRecuperacion(datos);
      setEnviado(true);
    } catch (e) {
      setErrorApi(errorDeEnvio(e, setError, ['email']));
    }
  });

  return (
    <Pantalla titulo="Recuperar contraseña">
      {enviado ? (
        // Siempre el mismo mensaje, exista o no el mail: no revelamos qué mails tienen cuenta.
        <p role="status">
          Si ese mail tiene una cuenta, te enviamos un enlace para elegir una contraseña nueva.
          Revisá también la carpeta de spam. El enlace vence en 1 hora.
        </p>
      ) : (
        <>
          <p className="mb-4">Escribí tu mail y te enviamos un enlace para elegir una nueva.</p>
          <AvisoError error={error} />
          <form onSubmit={(e) => void enviar(e)} noValidate className="grid gap-4">
            <Campo
              etiqueta="Mail"
              type="email"
              autoComplete="email"
              error={errors.email?.message}
              {...register('email')}
            />
            <Boton type="submit" enviando={isSubmitting}>
              Enviar enlace
            </Boton>
          </form>
        </>
      )}
      <div className="mt-4">
        <Enlace to="/ingresar">Volver a ingresar</Enlace>
      </div>
    </Pantalla>
  );
}

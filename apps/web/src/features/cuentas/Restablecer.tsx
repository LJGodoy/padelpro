import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useSearchParams } from 'react-router';
import { Boton } from '../../components/Boton';
import { Campo } from '../../components/Campo';
import type { ErrorApi } from '../../api/cliente';
import { restablecerPassword } from './api';
import { restablecerSchema } from './esquemas';
import type { DatosRestablecer } from './esquemas';
import { AvisoError, Enlace, Pantalla, errorDeEnvio } from './formulario';

export function Restablecer() {
  // El enlace del mail es /restablecer?token=...
  const token = useSearchParams()[0].get('token');
  const [listo, setListo] = useState(false);
  const [error, setErrorApi] = useState<ErrorApi | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<DatosRestablecer>({ resolver: zodResolver(restablecerSchema) });

  const enviar = handleSubmit(async ({ password }) => {
    setErrorApi(null);
    try {
      await restablecerPassword(token ?? '', password);
      setListo(true);
    } catch (e) {
      setErrorApi(errorDeEnvio(e, setError, ['password']));
    }
  });

  if (!token) {
    return (
      <Pantalla titulo="Contraseña nueva">
        <p role="alert">El enlace no es válido. Pedí uno nuevo.</p>
        <Enlace to="/recuperar">Pedir otro enlace</Enlace>
      </Pantalla>
    );
  }
  if (listo) {
    return (
      <Pantalla titulo="Contraseña nueva">
        <p role="status" className="mb-4">
          Listo, guardamos tu contraseña nueva. Ya podés ingresar.
        </p>
        <Enlace to="/ingresar">Ingresar</Enlace>
      </Pantalla>
    );
  }
  return (
    <Pantalla titulo="Contraseña nueva">
      <AvisoError error={error}>
        {error?.code === 'ENLACE_VENCIDO' && <Enlace to="/recuperar">Pedir otro enlace</Enlace>}
      </AvisoError>
      <form onSubmit={(e) => void enviar(e)} noValidate className="grid gap-4">
        <Campo
          etiqueta="Contraseña nueva (mínimo 8 caracteres)"
          type="password"
          autoComplete="new-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <Boton type="submit" enviando={isSubmitting}>
          Guardar contraseña
        </Boton>
      </form>
    </Pantalla>
  );
}

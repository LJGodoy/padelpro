import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useLocation, useNavigate } from 'react-router';
import { Boton } from '../../components/Boton';
import { Campo } from '../../components/Campo';
import type { ErrorApi } from '../../api/cliente';
import { iniciarSesion } from './api';
import { loginSchema } from './esquemas';
import type { DatosLogin } from './esquemas';
import { AvisoError, Enlace, Pantalla, errorDeEnvio } from './formulario';

export function Ingresar() {
  const navegar = useNavigate();
  const desde = (useLocation().state as { desde?: string } | null)?.desde ?? '/panel';
  const [error, setErrorApi] = useState<ErrorApi | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<DatosLogin>({ resolver: zodResolver(loginSchema) });

  const enviar = handleSubmit(async (datos) => {
    setErrorApi(null);
    try {
      await iniciarSesion(datos);
      void navegar(desde, { replace: true });
    } catch (e) {
      setErrorApi(errorDeEnvio(e, setError, ['email', 'password']));
    }
  });

  return (
    <Pantalla titulo="Ingresar">
      <AvisoError error={error} />
      <form onSubmit={(e) => void enviar(e)} noValidate className="grid gap-4">
        <Campo
          etiqueta="Mail"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <Campo
          etiqueta="Contraseña"
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <Boton type="submit" enviando={isSubmitting}>
          Ingresar
        </Boton>
      </form>
      <nav className="mt-4 grid justify-items-start">
        <Enlace to="/recuperar">Olvidé mi contraseña</Enlace>
        <Enlace to="/registro">Crear una cuenta</Enlace>
      </nav>
    </Pantalla>
  );
}

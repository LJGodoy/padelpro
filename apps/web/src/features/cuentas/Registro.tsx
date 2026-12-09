import { zodResolver } from '@hookform/resolvers/zod';
import { registroSchema } from '@padelpro/shared';
import type { Registro as DatosRegistro } from '@padelpro/shared';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router';
import { Boton } from '../../components/Boton';
import { Campo } from '../../components/Campo';
import type { ErrorApi } from '../../api/cliente';
import { registrar } from './api';
import { Marca } from '../../components/Marca';
import { AvisoError, Enlace, Miga, Pantalla, errorDeEnvio } from './formulario';

export function Registro() {
  const navegar = useNavigate();
  const [error, setErrorApi] = useState<ErrorApi | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<DatosRegistro>({ resolver: zodResolver(registroSchema) });

  const enviar = handleSubmit(async (datos) => {
    setErrorApi(null);
    try {
      await registrar(datos);
      void navegar('/panel', { replace: true });
    } catch (e) {
      setErrorApi(errorDeEnvio(e, setError, ['nombre', 'apellido', 'email', 'password']));
    }
  });

  return (
    <Pantalla
      titulo="Crear cuenta"
      miga={
        <Miga to="/">
          <Marca />
        </Miga>
      }
    >
      <div className="rounded-lg border border-regla bg-hoja p-5">
        <AvisoError error={error}>
          {error?.code === 'EMAIL_EN_USO' && <Enlace to="/ingresar">Ingresar con ese mail</Enlace>}
        </AvisoError>
        <form onSubmit={(e) => void enviar(e)} noValidate className="grid gap-4">
          <Campo
            etiqueta="Nombre"
            autoComplete="given-name"
            error={errors.nombre?.message}
            {...register('nombre')}
          />
          <Campo
            etiqueta="Apellido"
            autoComplete="family-name"
            error={errors.apellido?.message}
            {...register('apellido')}
          />
          <Campo
            etiqueta="Mail"
            type="email"
            autoComplete="email"
            error={errors.email?.message}
            {...register('email')}
          />
          <Campo
            etiqueta="Contraseña (mínimo 8 caracteres)"
            type="password"
            autoComplete="new-password"
            error={errors.password?.message}
            {...register('password')}
          />
          <Boton type="submit" enviando={isSubmitting}>
            Crear cuenta
          </Boton>
        </form>
        <div className="mt-3">
          <Enlace to="/ingresar">Ya tengo cuenta</Enlace>
        </div>
      </div>
    </Pantalla>
  );
}

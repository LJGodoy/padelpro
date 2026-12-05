import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Boton } from '../../components/Boton';
import { cerrarSesion } from './api';
import { useUsuario } from './Sesion';
import { Pantalla } from './formulario';

// Placeholder: P-04 lo reemplaza por la lista de circuitos.
export function Panel() {
  const usuario = useUsuario();
  const navegar = useNavigate();
  const [saliendo, setSaliendo] = useState(false);
  const salir = async () => {
    setSaliendo(true);
    await cerrarSesion().catch(() => undefined);
    void navegar('/ingresar', { replace: true });
  };
  return (
    <Pantalla titulo="Mis circuitos">
      <p className="mb-5">Hola, {usuario?.nombre}. Acá vas a ver tus circuitos.</p>
      <Boton variante="secundario" enviando={saliendo} onClick={() => void salir()}>
        Salir
      </Boton>
    </Pantalla>
  );
}

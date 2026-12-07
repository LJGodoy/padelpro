import { useNavigate } from 'react-router';
import { Boton } from '../../components/Boton';
import { PaletaYPelota } from '../../components/PaletaYPelota';
import { BotonDemo } from './BotonDemo';

export function Inicio() {
  const navegar = useNavigate();
  return (
    <main className="mx-auto w-full max-w-md">
      <PaletaYPelota />
      <div className="grid gap-3 px-5 py-6">
        <h1 className="text-titulo font-stretch-[112%]">PadelPro</h1>
        <p className="mb-2">Organizá tus circuitos y torneos de pádel desde el celular.</p>
        <Boton onClick={() => void navegar('/ingresar')}>Ingresar</Boton>
        <Boton variante="secundario" onClick={() => void navegar('/registro')}>
          Crear cuenta
        </Boton>
        <BotonDemo />
        <p className="text-secundario">
          Entrá a una cuenta de ejemplo con circuitos, torneos y jugadores cargados. Se borra en 24
          horas.
        </p>
      </div>
    </main>
  );
}

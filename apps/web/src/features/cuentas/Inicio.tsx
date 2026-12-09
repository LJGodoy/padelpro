import { useNavigate } from 'react-router';
import { Boton } from '../../components/Boton';
import { CanchaPlano } from '../../components/CanchaPlano';
import { Marca } from '../../components/Marca';
import { BotonDemo } from './BotonDemo';

/** Portada del producto: azul hondo con las líneas de la cancha; en la computadora, titular a la izquierda y accesos a la derecha. */
export function Inicio() {
  const navegar = useNavigate();
  return (
    <main className="relative min-h-dvh overflow-hidden bg-hondo text-blanco">
      <CanchaPlano />
      <div className="relative mx-auto flex min-h-dvh w-full max-w-5xl flex-col px-5 py-5 lg:px-8 lg:py-8">
        <h1 tabIndex={-1} className="outline-none">
          <Marca className="text-[1.05rem]" />
        </h1>
        <div className="mt-14 flex flex-1 flex-col justify-end gap-8 lg:mt-0 lg:grid lg:grid-cols-[1.3fr_1fr] lg:items-center lg:gap-16">
          <div>
            <p className="titular text-[3.6rem] leading-[0.88] lg:text-[5.75rem]">
              Tus circuitos y torneos de pádel, en una planilla.
            </p>
            <p className="mt-5 max-w-[26rem] text-azul-claro">
              Organizá tus circuitos y torneos de pádel desde el celular.
            </p>
          </div>
          <div className="grid gap-3 pb-1 lg:rounded-lg lg:border lg:border-blanco/20 lg:bg-hondo/70 lg:p-6">
            <Boton onClick={() => void navegar('/ingresar')}>Ingresar</Boton>
            <Boton
              variante="secundario"
              className="border-blanco! text-blanco! hover:bg-blanco/10!"
              onClick={() => void navegar('/registro')}
            >
              Crear cuenta
            </Boton>
            <BotonDemo sobreOscuro />
            <p className="text-aclaracion text-azul-claro">
              Entrá a una cuenta de ejemplo con circuitos, torneos y jugadores cargados. Se borra en
              24 horas.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}

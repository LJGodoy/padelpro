import { useState } from 'react';
import type { ReactNode } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router';
import type { Usuario } from '@padelpro/shared';
import { Marca } from '../../components/Marca';
import { mostrarFecha } from '../torneos/etiquetas';
import { cerrarSesion } from './api';

const trazo = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinejoin: 'round' as const,
};
const iconos: Record<string, ReactNode> = {
  circuitos: (
    <>
      <rect x="4" y="3" width="16" height="18" rx="1" {...trazo} />
      <path d="M4 12h16M12 3v18" {...trazo} strokeDasharray="2 2" />
    </>
  ),
  ranking: (
    <>
      <rect x="3" y="13" width="5" height="8" {...trazo} />
      <rect x="9.5" y="5" width="5" height="16" {...trazo} />
      <rect x="16" y="10" width="5" height="11" {...trazo} />
    </>
  ),
  agenda: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="1" {...trazo} />
      <path d="M3 10h18M8 3v4M16 3v4" {...trazo} />
    </>
  ),
  complejos: <path d="M3 21V9l9-5 9 5v12M3 21h18M9 21v-6h6v6" {...trazo} />,
  jugadores: (
    <>
      <circle cx="9" cy="8" r="3.5" {...trazo} />
      <circle cx="17" cy="9" r="2.5" {...trazo} />
      <path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M15 14.5c3 0 5.5 2 5.5 5" {...trazo} />
    </>
  ),
  cuentas: (
    <>
      <circle cx="12" cy="8" r="4" {...trazo} />
      <path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" {...trazo} />
    </>
  ),
};

interface Destino {
  a: string;
  icono: string;
  corto: string;
  /** El nombre completo: se ve en la computadora y es el nombre accesible del enlace. */
  largo: string;
}

/**
 * El marco de las pantallas con cuenta: barra superior y barra de pestañas abajo en el celular,
 * riel oscuro a la izquierda en la computadora. Un solo menú, que cambia de forma con el ancho.
 */
export function Marco({ usuario }: { usuario: Usuario }) {
  const navegar = useNavigate();
  const [saliendo, setSaliendo] = useState(false);
  const salir = async () => {
    setSaliendo(true);
    await cerrarSesion().catch(() => undefined);
    void navegar('/ingresar', { replace: true });
  };

  const destinos: Destino[] = [
    { a: '/panel', icono: 'circuitos', corto: 'Circuitos', largo: 'Mis circuitos' },
    { a: '/ranking', icono: 'ranking', corto: 'Ranking', largo: 'Ranking' },
    { a: '/agenda', icono: 'agenda', corto: 'Agenda', largo: 'Agenda del día' },
    { a: '/complejos', icono: 'complejos', corto: 'Complejos', largo: 'Complejos y canchas' },
    { a: '/jugadores', icono: 'jugadores', corto: 'Jugadores', largo: 'Jugadores' },
    ...(usuario.rol === 'ADMIN'
      ? [{ a: '/admin', icono: 'cuentas', corto: 'Cuentas', largo: 'Cuentas de los dueños' }]
      : []),
  ];

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-regla bg-hoja px-4 lg:h-dvh lg:flex-col lg:items-stretch lg:justify-start lg:border-0 lg:bg-tinta lg:px-3 lg:py-5 lg:text-[#d7d3c9]">
        <Marca className="lg:mx-2 lg:mb-7 lg:text-blanco" />
        <nav
          aria-label="Principal"
          className="fixed inset-x-0 bottom-0 z-20 border-t border-regla bg-hoja pb-[env(safe-area-inset-bottom)] lg:static lg:border-0 lg:bg-transparent lg:pb-0"
        >
          <p className="rotulo mx-2 mb-2 hidden text-[#8f8b82] lg:block">Club</p>
          <ul className="grid auto-cols-fr grid-flow-col lg:grid-flow-row lg:gap-0.5">
            {destinos.map((d) => (
              <li key={d.a}>
                <NavLink
                  to={d.a}
                  aria-label={d.largo}
                  className={({ isActive }) =>
                    `relative flex min-h-16 flex-col items-center justify-center gap-1 text-[0.72rem] font-semibold lg:min-h-10 lg:flex-row lg:justify-start lg:gap-2.5 lg:rounded-md lg:px-2.5 lg:text-[0.9rem] lg:font-medium ${
                      isActive
                        ? 'text-tinta before:absolute before:inset-x-[28%] before:top-0 before:h-[3px] before:bg-tinta lg:bg-[#2a2c31] lg:text-blanco lg:before:hidden'
                        : 'text-tinta-2 hover:text-tinta lg:text-[#d7d3c9] lg:hover:bg-[#22242a] lg:hover:text-blanco'
                    }`
                  }
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true" className="size-[22px] lg:size-5">
                    {iconos[d.icono]}
                  </svg>
                  <span className="lg:hidden">{d.corto}</span>
                  <span className="hidden lg:inline">{d.largo}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex items-center gap-3 lg:mt-auto lg:grid lg:gap-2 lg:px-2">
          <p className="hidden text-aclaracion text-[#8f8b82] lg:block">
            {usuario.nombre} {usuario.apellido}
          </p>
          <button
            type="button"
            disabled={saliendo}
            onClick={() => void salir()}
            className="min-h-11 rounded-md px-2 text-[0.9rem] font-semibold underline decoration-regla underline-offset-4 hover:decoration-tinta disabled:text-tinta-2 lg:justify-self-start lg:px-0 lg:text-[#d7d3c9] lg:decoration-[#55534d] lg:hover:text-blanco"
          >
            {saliendo ? 'Saliendo…' : 'Salir'}
          </button>
        </div>
      </aside>
      <div className="min-w-0 pb-24 lg:pb-10">
        {usuario.demoHasta && (
          <p
            role="note"
            className="bg-tinta px-4 py-1.5 text-center text-aclaracion text-[#e8e5dc]"
          >
            Estás en una demo. Los datos son de ejemplo y se borran el{' '}
            <b className="font-semibold text-pelota">{mostrarFecha(usuario.demoHasta)}</b>.
          </p>
        )}
        <Outlet />
      </div>
    </div>
  );
}

import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { Marco } from './Marco';
import { alCambiarSesion, renovarSesion } from '../../api/cliente';
import type { Usuario } from '@padelpro/shared';

// undefined: todavía no sabemos si hay sesión. null: no hay.
const Contexto = createContext<Usuario | null | undefined>(undefined);

export function SesionProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null | undefined>(undefined);
  useEffect(() => {
    const dejar = alCambiarSesion((s) => setUsuario(s?.usuario ?? null));
    void renovarSesion();
    return dejar;
  }, []);
  return <Contexto.Provider value={usuario}>{children}</Contexto.Provider>;
}

/** Ruta de layout: solo las páginas con cuenta renuevan la sesión; las públicas no. */
export function ConSesion() {
  return (
    <SesionProvider>
      <Outlet />
    </SesionProvider>
  );
}

/** El usuario con sesión, null si no hay, undefined mientras se comprueba. */
export const useUsuario = () => useContext(Contexto);

export function RutaPrivada() {
  const usuario = useUsuario();
  const ubicacion = useLocation();
  if (usuario === undefined) {
    return (
      <p role="status" className="p-5">
        Cargando…
      </p>
    );
  }
  if (usuario === null) {
    return <Navigate to="/ingresar" replace state={{ desde: ubicacion.pathname }} />;
  }
  return <Marco usuario={usuario} />;
}

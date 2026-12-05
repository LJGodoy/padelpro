import { Route, Routes } from 'react-router';
import { Inicio } from './features/cuentas/Inicio';
import { Ingresar } from './features/cuentas/Ingresar';
import { Panel } from './features/cuentas/Panel';
import { Recuperar } from './features/cuentas/Recuperar';
import { Registro } from './features/cuentas/Registro';
import { Restablecer } from './features/cuentas/Restablecer';
import { RutaPrivada, SesionProvider } from './features/cuentas/Sesion';

// El Router lo pone main.tsx (y los tests, con MemoryRouter).
export function App() {
  return (
    <SesionProvider>
      <Routes>
        <Route path="/" element={<Inicio />} />
        <Route path="/ingresar" element={<Ingresar />} />
        <Route path="/registro" element={<Registro />} />
        <Route path="/recuperar" element={<Recuperar />} />
        <Route path="/restablecer" element={<Restablecer />} />
        <Route element={<RutaPrivada />}>
          <Route path="/panel" element={<Panel />} />
        </Route>
      </Routes>
    </SesionProvider>
  );
}

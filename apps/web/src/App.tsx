import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { Route, Routes } from 'react-router';
import { Admin } from './features/admin/Admin';
import { Agenda } from './features/agenda/Agenda';
import { Complejos } from './features/circuitos/Complejos';
import { Panel } from './features/circuitos/Panel';
import { Inicio } from './features/cuentas/Inicio';
import { Ingresar } from './features/cuentas/Ingresar';
import { PantallaRanking } from './features/ranking/PantallaRanking';
import { Registro } from './features/cuentas/Registro';
import { ConSesion, RutaPrivada } from './features/cuentas/Sesion';
import { Fixture } from './features/fixture/Fixture';
import { Inscriptos } from './features/inscriptos/Inscriptos';
import { Jugadores } from './features/jugadores/Jugadores';
import { Circuito } from './features/publico/Circuito';
import { Inscripcion } from './features/publico/Inscripcion';
import { Portada } from './features/publico/Portada';
import { DetalleTorneo } from './features/torneos/DetalleTorneo';
import { ListaTorneos } from './features/torneos/ListaTorneos';
import { NuevoTorneo } from './features/torneos/NuevoTorneo';

// El Router lo pone main.tsx (y los tests, con MemoryRouter).
export function App() {
  // Un cliente por montaje: así los tests no comparten caché. Sin reintentos automáticos, Carga ofrece "Reintentar".
  const [cliente] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  );
  return (
    <QueryClientProvider client={cliente}>
      <Routes>
        <Route path="/t/:codigo" element={<Portada />} />
        <Route path="/t/:codigo/inscripcion" element={<Inscripcion />} />
        <Route path="/c/:slug" element={<Circuito />} />
        <Route element={<ConSesion />}>
          <Route path="/" element={<Inicio />} />
          <Route path="/ingresar" element={<Ingresar />} />
          <Route path="/registro" element={<Registro />} />
          <Route element={<RutaPrivada />}>
            <Route path="/panel" element={<Panel />} />
            <Route path="/ranking" element={<PantallaRanking />} />
            <Route path="/jugadores" element={<Jugadores />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="/agenda" element={<Agenda />} />
            <Route path="/complejos" element={<Complejos />} />
            <Route path="/circuitos/:id" element={<ListaTorneos />} />
            <Route path="/torneos/nuevo" element={<NuevoTorneo />} />
            <Route path="/torneos/:id" element={<DetalleTorneo />} />
            <Route path="/torneos/:id/inscriptos" element={<Inscriptos />} />
            <Route path="/torneos/:id/fixture" element={<Fixture />} />
          </Route>
        </Route>
      </Routes>
    </QueryClientProvider>
  );
}

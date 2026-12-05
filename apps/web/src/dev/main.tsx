import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../index.css';
import { Componentes } from './Componentes';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Componentes />
  </StrictMode>,
);

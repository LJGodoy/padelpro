import type { ReactNode } from 'react';
import { useParams } from 'react-router';
import type { TorneoPublico } from '@padelpro/shared';
import { ErrorApi } from '../../api/cliente';
import { Carga } from '../../components/Carga';
import { Titulo } from '../../components/Titulo';
import { useTorneoPublico } from './api';

const estaPagina = 'mx-auto w-full max-w-md px-5 py-6';

/** Carga el torneo del link y resuelve cargando, error y "no existe"; con datos, llama a las hijas. */
export function ConTorneo({
  children,
}: {
  children: (torneo: TorneoPublico, codigo: string) => ReactNode;
}) {
  const { codigo = '' } = useParams();
  const consulta = useTorneoPublico(codigo);
  if (consulta.error instanceof ErrorApi && consulta.error.code === 'NO_ENCONTRADO') {
    return (
      <main className={estaPagina}>
        <Titulo texto="Torneo no encontrado" />
        <h1 tabIndex={-1} className="mb-3 text-titulo outline-none font-stretch-[112%]">
          No encontramos este torneo
        </h1>
        <p>Revisá que el link esté completo o pedile uno nuevo al organizador.</p>
      </main>
    );
  }
  return (
    <Carga consulta={consulta} vacio="">
      {(torneo) => children(torneo, codigo)}
    </Carga>
  );
}

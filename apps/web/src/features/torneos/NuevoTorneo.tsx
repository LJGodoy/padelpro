import { useNavigate, useSearchParams } from 'react-router';
import { Miga, Pantalla } from '../cuentas/formulario';
import { FormTorneoCargado } from './FormTorneo';

/** /torneos/nuevo, con ?circuito=<id> para llegar con el circuito elegido. */
export function NuevoTorneo() {
  const navegar = useNavigate();
  const circuito = useSearchParams()[0].get('circuito') ?? undefined;
  const volver = circuito ? `/circuitos/${circuito}` : '/panel';
  return (
    <Pantalla
      titulo="Nuevo torneo"
      miga={
        <>
          <Miga to="/panel">Mis circuitos</Miga>
          {circuito && (
            <>
              {' '}
              / <Miga to={volver}>Torneos</Miga>
            </>
          )}
        </>
      }
    >
      <FormTorneoCargado
        circuitoInicial={circuito}
        alTerminar={(t) => void navegar(`/torneos/${t.id}`)}
        alCancelar={() => void navegar(volver)}
      />
    </Pantalla>
  );
}

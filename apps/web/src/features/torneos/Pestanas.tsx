import { NavLink } from 'react-router';

/** Las pestañas de un torneo, debajo del título: Resumen, Inscriptos y Fixture. */
export function PestanasTorneo({ id }: { id: string }) {
  const clase = ({ isActive }: { isActive: boolean }) =>
    `-mb-4 inline-flex min-h-11 items-center border-b-[3px] pt-1 text-[0.9rem] font-semibold ${isActive ? 'border-tinta text-tinta' : 'border-transparent text-tinta-2 hover:text-tinta'}`;
  return (
    <nav aria-label="Secciones del torneo" className="mt-4 flex gap-6">
      <NavLink end to={`/torneos/${id}`} className={clase}>
        Resumen
      </NavLink>
      <NavLink to={`/torneos/${id}/inscriptos`} className={clase}>
        Inscriptos
      </NavLink>
      <NavLink to={`/torneos/${id}/fixture`} className={clase}>
        Fixture
      </NavLink>
    </nav>
  );
}

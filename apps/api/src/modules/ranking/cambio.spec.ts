import { cambioEnRanking } from './cambio';

const t = new Date('2026-06-01T12:00:00Z');
const antes = new Date('2026-05-01T12:00:00Z');
const despues = new Date('2026-07-01T12:00:00Z');
const masTarde = new Date('2026-08-01T12:00:00Z');

describe('cambio de categoría en el ranking', () => {
  it('sin cambios después del torneo no hay marca', () => {
    expect(cambioEnRanking(5, [], t)).toBeNull();
    expect(cambioEnRanking(5, [{ categoriaAnterior: 6, cambiadaEn: antes }], t)).toBeNull();
  });

  it('usa el primer cambio posterior, aunque el historial venga desordenado', () => {
    const historial = [
      { categoriaAnterior: 6, cambiadaEn: masTarde },
      { categoriaAnterior: 7, cambiadaEn: despues },
      { categoriaAnterior: 8, cambiadaEn: antes },
    ];
    expect(cambioEnRanking(5, historial, t)).toEqual({ sentido: 'ASCENDIDO', categoria: 5 });
    expect(cambioEnRanking(8, historial, t)).toEqual({ sentido: 'DESCENDIDO', categoria: 8 });
  });

  it('si volvió a la misma categoría no hay marca', () => {
    expect(cambioEnRanking(7, [{ categoriaAnterior: 7, cambiadaEn: despues }], t)).toBeNull();
  });

  it('un cambio en el mismo instante del torneo cuenta como anterior', () => {
    expect(cambioEnRanking(5, [{ categoriaAnterior: 6, cambiadaEn: t }], t)).toBeNull();
  });
});

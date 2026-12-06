// SDD 4.8. Puntos del ranking por pareja: los dos jugadores reciben lo mismo.
export type Instancia =
  'CAMPEON' | 'FINALISTA' | 'SEMIFINAL' | 'CUARTOS' | 'OCTAVOS' | 'DIECISEISAVOS' | 'ZONA';

export const PUNTOS: Record<Instancia, number> = {
  CAMPEON: 1000,
  FINALISTA: 800,
  SEMIFINAL: 600,
  CUARTOS: 400,
  OCTAVOS: 200,
  DIECISEISAVOS: 150,
  ZONA: 100,
};

// Instancia en la que perdió una pareja, según las parejas que quedaban en esa ronda (2 = final).
export function instanciaDeLlave(parejasEnRonda: number): Instancia {
  const porRonda: Record<number, Instancia> = {
    2: 'FINALISTA',
    4: 'SEMIFINAL',
    8: 'CUARTOS',
    16: 'OCTAVOS',
    32: 'DIECISEISAVOS',
  };
  const instancia = porRonda[parejasEnRonda];
  if (!instancia) throw new RangeError(`Ronda de ${parejasEnRonda} parejas inválida`);
  return instancia;
}

// Zona única: el 1ro es campeón, el 2do finalista y el resto suma 100.
export function instanciaZonaUnica(puesto: number): Instancia {
  return puesto === 1 ? 'CAMPEON' : puesto === 2 ? 'FINALISTA' : 'ZONA';
}

// No suma nada la descalificada en la zona ni la que no jugó ningún partido.
export function puntosDePareja(
  instancia: Instancia,
  estado: { descalificada: boolean; partidosJugados: number },
): number {
  return estado.descalificada || estado.partidosJugados === 0 ? 0 : PUNTOS[instancia];
}

// SDD 4.7. Devuelven los ids de los resultados que se borrarían; la API los manda con
// RESULTADOS_AFECTADOS y espera la confirmación del dueño (P-11).
export interface PartidoConResultado {
  id: string;
  conResultado: boolean;
}

export interface PartidoDeLlaveConResultado extends PartidoConResultado {
  fuentes: readonly string[]; // ids de los partidos cuyos ganadores juegan este
}

const conResultado = (partidos: readonly PartidoConResultado[]): string[] =>
  partidos.filter((p) => p.conResultado).map((p) => p.id);

// Zona de 4: si cambia el ganador de un partido de la 1ra ronda, cambia quién juega la 2da.
export function afectadosEnZonaDe4(
  ganadorAntes: string,
  ganadorDespues: string,
  segundaRonda: readonly PartidoConResultado[],
): string[] {
  return ganadorAntes === ganadorDespues ? [] : conResultado(segundaRonda);
}

// Corrección en una zona, con la llave ya armada. Sin resultados en la llave, se vuelve a armar;
// con resultados, solo si clasifican otras parejas, y entonces se borran todos.
export function cambiosEnLlave(
  clasificadosAntes: readonly string[],
  clasificadosDespues: readonly string[],
  llave: readonly PartidoConResultado[],
): { rearmar: boolean; borrar: string[] } {
  const borrar = conResultado(llave);
  const mismas =
    clasificadosAntes.length === clasificadosDespues.length &&
    clasificadosDespues.every((id) => clasificadosAntes.includes(id));
  if (borrar.length > 0 && mismas) return { rearmar: false, borrar: [] };
  return { rearmar: true, borrar };
}

// Corrección en la llave: si cambia el ganador, caen los resultados de los partidos que siguen hasta la final.
export function afectadosEnLlave(
  partidoId: string,
  ganadorAntes: string,
  ganadorDespues: string,
  llave: readonly PartidoDeLlaveConResultado[],
): string[] {
  if (ganadorAntes === ganadorDespues) return [];
  const afectados: string[] = [];
  const siguienteDe = (id: string) => llave.find((x) => x.fuentes.includes(id));
  for (let p = siguienteDe(partidoId); p; p = siguienteDe(p.id)) {
    if (p.conResultado) afectados.push(p.id);
  }
  return afectados;
}

// Pareja retirada o descalificada: pierde por W.O. cada partido pendiente que le toque.
// Si se cruzan dos, avanza la que figura primera (a). null: ninguna es baja, se juega.
export function ganadorPorBaja(a: string, b: string, bajas: ReadonlySet<string>): string | null {
  if (bajas.has(a)) return bajas.has(b) ? a : b;
  return bajas.has(b) ? a : null;
}

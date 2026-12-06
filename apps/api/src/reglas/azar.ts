// Azar con semilla: los mismos datos y el mismo sorteo dan siempre el mismo resultado (P-09).
export type Azar = () => number; // de 0 (incluido) a 1 (excluido)

// mulberry32: chico, rápido y suficiente para sorteos y órdenes de prueba.
export function azarCon(semilla: number): Azar {
  let s = semilla >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Fisher-Yates sobre una copia.
export function mezclar<T>(lista: readonly T[], azar: Azar): T[] {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

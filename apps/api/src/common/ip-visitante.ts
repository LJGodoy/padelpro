interface PeticionConIp {
  headers: Record<string, string | string[] | undefined>;
  socket: { remoteAddress?: string };
}

const primero = (valor: string | string[] | undefined): string | undefined =>
  (Array.isArray(valor) ? valor[0] : valor)?.split(',')[0]?.trim() || undefined;

// En Vercel la red de borde reescribe estos encabezados, así que el cliente no los puede falsear
// (x-vercel-forwarded-for sobrevive aunque haya otro proxy encima). Fuera de Vercel cualquiera
// puede mandarlos, por eso ahí solo vale la IP de la conexión.
export function ipDelVisitante(
  req: PeticionConIp,
  enVercel: boolean = process.env.VERCEL === '1',
): string {
  const ip = enVercel
    ? (primero(req.headers['x-vercel-forwarded-for']) ?? primero(req.headers['x-forwarded-for']))
    : undefined;
  return ip ?? req.socket.remoteAddress ?? 'desconocida';
}

// Unica utilidad de fechas (ADR-14, EC-34): se guarda en UTC y se muestra en hora argentina.
// Argentina no tiene horario de verano, pero se usa la zona IANA y no un -3 fijo.
const zona = 'America/Argentina/Buenos_Aires';

const formato = new Intl.DateTimeFormat('en-US', {
  timeZone: zona,
  calendar: 'gregory',
  numberingSystem: 'latn',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

function partes(fecha: Date): Record<string, string> {
  if (Number.isNaN(fecha.getTime())) throw new RangeError('Fecha invalida');
  return Object.fromEntries(formato.formatToParts(fecha).map((p) => [p.type, p.value]));
}

// Para la API: 2026-12-12T19:00:00-03:00 (docs/api.md seccion 1). Descarta los milisegundos.
export function aIsoArgentina(fecha: Date): string {
  const p = partes(fecha);
  const local = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  const minutos = Math.round((local - Math.floor(fecha.getTime() / 1000) * 1000) / 60000);
  const signo = minutos < 0 ? '-' : '+';
  const hh = String(Math.floor(Math.abs(minutos) / 60)).padStart(2, '0');
  const mm = String(Math.abs(minutos) % 60).padStart(2, '0');
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}${signo}${hh}:${mm}`;
}

// Para las pantallas: 12/12/2026 19:00, sin depender del idioma ni la zona del navegador.
export function formatearArgentina(fecha: Date): string {
  const p = partes(fecha);
  return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}`;
}

// Para filtros por día (GET /agenda): el instante en que en Argentina es esa fecha (AAAA-MM-DD)
// y esa hora (HH:MM).
export function desdeHoraArgentina(fecha: string, hora: string): Date {
  const comoUtc = new Date(`${fecha}T${hora}:00Z`);
  const p = partes(comoUtc);
  const local = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return new Date(2 * comoUtc.getTime() - local);
}

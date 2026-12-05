import { ipDelVisitante } from './ip-visitante';

const peticion = (headers: Record<string, string>) => ({
  headers,
  socket: { remoteAddress: '203.0.113.9' },
});

describe('ipDelVisitante (ADR-10)', () => {
  it('fuera de Vercel ignora los encabezados que manda el cliente', () => {
    const req = peticion({ 'x-forwarded-for': '1.1.1.1', 'x-vercel-forwarded-for': '2.2.2.2' });
    expect(ipDelVisitante(req, false)).toBe('203.0.113.9');
  });

  it('en Vercel usa x-vercel-forwarded-for y luego x-forwarded-for', () => {
    expect(ipDelVisitante(peticion({ 'x-vercel-forwarded-for': '198.51.100.7' }), true)).toBe(
      '198.51.100.7',
    );
    expect(ipDelVisitante(peticion({ 'x-forwarded-for': '198.51.100.8, 10.0.0.1' }), true)).toBe(
      '198.51.100.8',
    );
  });

  it('sin encabezados usa la conexión', () => {
    expect(ipDelVisitante(peticion({}), true)).toBe('203.0.113.9');
  });
});

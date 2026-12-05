import { CorreoService } from './correo.service';

const VARIABLES = [
  'GMAIL_CLIENT_ID',
  'GMAIL_CLIENT_SECRET',
  'GMAIL_REFRESH_TOKEN',
  'MAIL_FROM',
  'VERCEL',
];
const respuesta = (ok: boolean, status: number, cuerpo: unknown = {}) =>
  ({ ok, status, json: () => Promise.resolve(cuerpo) }) as Response;

describe('CorreoService', () => {
  const original = { ...process.env };
  let fetchMock: jest.Mock;

  beforeEach(() => {
    VARIABLES.forEach((v) => delete process.env[v]);
    fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;
  });
  afterAll(() => {
    process.env = original;
  });

  const conVariables = () => {
    Object.assign(process.env, {
      GMAIL_CLIENT_ID: 'id',
      GMAIL_CLIENT_SECRET: 'secreto',
      GMAIL_REFRESH_TOKEN: 'refresco',
      MAIL_FROM: 'padelpro@example.com',
    });
  };
  const exitoso = () =>
    fetchMock.mockImplementation((url: string) =>
      Promise.resolve(
        url.includes('oauth2')
          ? respuesta(true, 200, { access_token: 'acceso', expires_in: 3600 })
          : respuesta(true, 200),
      ),
    );

  it('arma el mensaje MIME con asunto, destinatario y enlace', async () => {
    conVariables();
    exitoso();
    await new CorreoService().enviarRecuperacion(
      'ana@example.com',
      'https://padelpro.test/r?t=abc',
    );

    const envio = fetchMock.mock.calls[1] as [string, RequestInit];
    expect((envio[1].headers as Record<string, string>).Authorization).toBe('Bearer acceso');
    const raw = (JSON.parse(envio[1].body as string) as { raw: string }).raw;
    const mime = Buffer.from(raw, 'base64url').toString('utf8');
    const [encabezados, cuerpoB64] = mime.split('\r\n\r\n');
    const asunto = /Subject: =\?UTF-8\?B\?(.+)\?=/.exec(encabezados)![1];
    expect(Buffer.from(asunto, 'base64').toString('utf8')).toBe(
      'Elegí una contraseña nueva para PadelPro',
    );
    expect(encabezados).toContain('To: ana@example.com');
    expect(encabezados).toContain('From: padelpro@example.com');
    const cuerpo = Buffer.from(cuerpoB64.replace(/\r\n/g, ''), 'base64').toString('utf8');
    expect(cuerpo).toContain('https://padelpro.test/r?t=abc');
    expect(cuerpo).toContain('1 hora');
  });

  it('reutiliza el token de acceso entre envíos', async () => {
    conVariables();
    exitoso();
    const servicio = new CorreoService();
    await servicio.enviarRecuperacion('a@example.com', 'https://x.test/1');
    await servicio.enviarRecuperacion('b@example.com', 'https://x.test/2');
    const pedidosToken = fetchMock.mock.calls.filter(([url]) => String(url).includes('oauth2'));
    expect(pedidosToken).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('sin variables no llama a fetch y resuelve', async () => {
    await expect(
      new CorreoService().enviarRecuperacion('a@example.com', 'https://x.test'),
    ).resolves.toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sin variables en Vercel falla', async () => {
    process.env.VERCEL = '1';
    await expect(
      new CorreoService().enviarRecuperacion('a@example.com', 'https://x.test'),
    ).rejects.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('el error de Gmail trae el status y no filtra datos', async () => {
    conVariables();
    fetchMock.mockImplementation((url: string) =>
      Promise.resolve(
        url.includes('oauth2')
          ? respuesta(true, 200, { access_token: 'acceso', expires_in: 3600 })
          : respuesta(false, 403, { error: 'detalle ana@example.com' }),
      ),
    );
    const error = await new CorreoService()
      .enviarRecuperacion('ana@example.com', 'https://x.test/secreto')
      .catch((e: Error) => e);
    expect((error as Error).message).toContain('403');
    expect((error as Error).message).not.toMatch(/ana@|secreto|detalle/);
  });

  it('rechaza un destino con saltos de línea', async () => {
    conVariables();
    exitoso();
    await expect(
      new CorreoService().enviarRecuperacion(
        'a@example.com\r\nBcc: x@example.com',
        'https://x.test',
      ),
    ).rejects.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

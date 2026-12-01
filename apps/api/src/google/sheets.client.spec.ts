const dobles = vi.hoisted(() => ({
  iniciarAuth: vi.fn(),
  getClient: vi.fn(),
  crearSheets: vi.fn(),
}));
vi.mock('googleapis', () => ({
  google: {
    auth: {
      GoogleAuth: class {
        constructor() {
          dobles.iniciarAuth();
        }
        getClient() {
          return dobles.getClient();
        }
      },
    },
    sheets: dobles.crearSheets,
  },
}));

describe('cliente compartido de Google Sheets', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    dobles.getClient.mockResolvedValue({});
    dobles.crearSheets.mockReturnValue({ spreadsheets: {} });
  });
  it('reutiliza el cliente ante llamadas simultáneas y posteriores', async () => {
    const { crearClienteSheets } = await import('./sheets.client.js');
    const [a, b, c] = await Promise.all([
      crearClienteSheets(),
      crearClienteSheets(),
      crearClienteSheets(),
    ]);
    expect(a).toBe(b);
    expect(b).toBe(c);
    expect(await crearClienteSheets()).toBe(a);
    expect(dobles.iniciarAuth).toHaveBeenCalledTimes(1);
    expect(dobles.getClient).toHaveBeenCalledTimes(1);
    expect(dobles.crearSheets).toHaveBeenCalledTimes(1);
  });
  it('recupera la conexión si falla su primera inicialización', async () => {
    dobles.getClient.mockRejectedValueOnce(new Error('Error temporal de autenticación'));
    const { crearClienteSheets } = await import('./sheets.client.js');
    await expect(crearClienteSheets()).rejects.toThrow('Error temporal de autenticación');
    await expect(crearClienteSheets()).resolves.toHaveProperty('spreadsheets');
    expect(dobles.getClient).toHaveBeenCalledTimes(2);
    expect(dobles.crearSheets).toHaveBeenCalledTimes(1);
  });
});

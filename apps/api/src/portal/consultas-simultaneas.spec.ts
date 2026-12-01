import { crearClienteSheets } from '../google/sheets.client.js';
import { estructura, type Libro } from './estructura.js';
import { conLecturaCompartida, LibroPortal, libroNuevo } from './libro.js';

vi.mock('../google/sheets.client.js', () => ({ crearClienteSheets: vi.fn() }));

describe('detección del libro durante consultas simultáneas', () => {
  afterEach(() => vi.restoreAllMocks());
  it('lee la estructura una sola vez por petición y detecta cambios en la siguiente', async () => {
    const tablas = Object.keys(estructura) as (keyof typeof estructura)[];
    const get = vi.fn().mockResolvedValue({
      data: { sheets: tablas.map((title) => ({ properties: { title } })) },
    });
    const batchGet = vi.fn().mockResolvedValue({
      data: { valueRanges: tablas.map((t) => ({ values: [[...estructura[t]]] })) },
    });
    vi.mocked(crearClienteSheets).mockResolvedValue({
      spreadsheets: { get, values: { batchGet } },
    } as unknown as Awaited<ReturnType<typeof crearClienteSheets>>);
    await conLecturaCompartida(async () => {
      const libro = await libroNuevo();
      expect((await libro?.leer())?.Clases).toEqual([]);
    });
    expect(get).toHaveBeenCalledTimes(1);
    expect(batchGet).toHaveBeenCalledTimes(1);
    batchGet.mockResolvedValue({
      data: {
        valueRanges: tablas.map((t) => ({
          values: [[...estructura[t]], ...(t === 'Clases' ? [[1, 'Actualizada']] : [])],
        })),
      },
    });
    await conLecturaCompartida(async () => {
      const libro = await libroNuevo();
      expect((await libro?.leer())?.Clases[0][1]).toBe('Actualizada');
    });
    expect(get).toHaveBeenCalledTimes(2);
    expect(batchGet).toHaveBeenCalledTimes(2);
  });
  it('comparte detección y lectura en curso, pero vuelve a consultar en la siguiente petición', async () => {
    const get = vi.fn().mockResolvedValue({
      data: { sheets: [{ properties: { title: 'Inscripciones' } }] },
    });
    vi.mocked(crearClienteSheets).mockResolvedValue({
      spreadsheets: { get },
    } as unknown as Awaited<ReturnType<typeof crearClienteSheets>>);
    let resolver!: (valor: Libro) => void;
    const pendiente = new Promise<Libro>((res) => {
      resolver = res;
    });
    const leer = vi
      .spyOn(LibroPortal.prototype as unknown as { leerActual: () => Promise<Libro> }, 'leerActual')
      .mockReturnValueOnce(pendiente)
      .mockResolvedValue({ Clases: [[2]] } as Libro);
    const consultas = Array.from({ length: 3 }, () =>
      conLecturaCompartida(async () => {
        const libro = await libroNuevo();
        if (!libro) throw new Error('Falta el libro de prueba');
        return libro.leer();
      }),
    );
    await vi.waitFor(() => expect(leer).toHaveBeenCalledTimes(1));
    resolver({ Clases: [[1]] } as Libro);
    const resultados = await Promise.all(consultas);
    expect(get).toHaveBeenCalledTimes(1);
    expect(resultados.map((l) => l.Clases)).toEqual([[[1]], [[1]], [[1]]]);
    await conLecturaCompartida(async () => {
      const libro = await libroNuevo();
      expect((await libro?.leer())?.Clases).toEqual([[2]]);
    });
    expect(get).toHaveBeenCalledTimes(2);
    expect(leer).toHaveBeenCalledTimes(2);
  });
});

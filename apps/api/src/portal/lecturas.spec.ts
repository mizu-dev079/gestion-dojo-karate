import type { Libro } from './estructura.js';
import { conLecturaCompartida, LibroPortal } from './libro.js';

describe('lecturas limitadas a la petición', () => {
  it('comparte el resultado, entrega copias y vuelve a leer en otra petición', async () => {
    const libro = new LibroPortal({} as never);
    const leer = vi
      .spyOn(libro as unknown as { leerActual: () => Promise<Libro> }, 'leerActual')
      .mockResolvedValue({ Clases: [[1]] } as Libro);
    await conLecturaCompartida(async () => {
      const primera = await libro.leer();
      primera.Clases.push([2]);
      expect((await libro.leer()).Clases).toEqual([[1]]);
      expect(leer).toHaveBeenCalledTimes(1);
    });
    leer.mockResolvedValue({ Clases: [[3]] } as Libro);
    await conLecturaCompartida(async () => {
      expect((await libro.leer()).Clases).toEqual([[3]]);
    });
    expect(leer).toHaveBeenCalledTimes(2);
  });
  it('fuera de una petición no mantiene una lectura antigua', async () => {
    const libro = new LibroPortal({} as never);
    const leer = vi
      .spyOn(libro as unknown as { leerActual: () => Promise<Libro> }, 'leerActual')
      .mockResolvedValue({ Clases: [[1]] } as Libro);
    await libro.leer();
    leer.mockResolvedValue({ Clases: [[2]] } as Libro);
    expect((await libro.leer()).Clases).toEqual([[2]]);
    expect(leer).toHaveBeenCalledTimes(2);
  });
  it('agrupa peticiones simultáneas sin compartir objetos modificables entre usuarios', async () => {
    const libro = new LibroPortal({} as never);
    let resolver!: (valor: Libro) => void;
    const pendiente = new Promise<Libro>((res) => {
      resolver = res;
    });
    const leer = vi
      .spyOn(libro as unknown as { leerActual: () => Promise<Libro> }, 'leerActual')
      .mockReturnValue(pendiente);
    const primera = conLecturaCompartida(() => libro.leer());
    const segunda = conLecturaCompartida(() => libro.leer());
    resolver({ Clases: [[1]] } as Libro);
    const [a, b] = await Promise.all([primera, segunda]);
    expect(leer).toHaveBeenCalledTimes(1);
    a.Clases[0][0] = 99;
    expect(b.Clases).toEqual([[1]]);
    leer.mockResolvedValue({ Clases: [[2]] } as Libro);
    expect((await conLecturaCompartida(() => libro.leer())).Clases).toEqual([[2]]);
    expect(leer).toHaveBeenCalledTimes(2);
  });
  it('permite reintentar tras un error sin conservar una promesa rechazada', async () => {
    const libro = new LibroPortal({} as never);
    const leer = vi
      .spyOn(libro as unknown as { leerActual: () => Promise<Libro> }, 'leerActual')
      .mockRejectedValueOnce(new Error('Error temporal'))
      .mockResolvedValue({ Clases: [[2]] } as Libro);
    await expect(conLecturaCompartida(() => libro.leer())).rejects.toThrow('Error temporal');
    expect((await conLecturaCompartida(() => libro.leer())).Clases).toEqual([[2]]);
    expect(leer).toHaveBeenCalledTimes(2);
  });
  it('una lectura iniciada antes de modificar no se reutiliza después de la operación', async () => {
    const libro = new LibroPortal({} as never);
    let resolver!: (valor: Libro) => void;
    const pendiente = new Promise<Libro>((res) => {
      resolver = res;
    });
    vi.spyOn(libro as unknown as { leerActual: () => Promise<Libro> }, 'leerActual')
      .mockReturnValueOnce(pendiente)
      .mockResolvedValueOnce({ Clases: [[2]] } as Libro)
      .mockResolvedValue({ Clases: [[3]] } as Libro);
    const antigua = conLecturaCompartida(() => libro.leer());
    await libro.modificar(() => 'sin cambios');
    const nueva = conLecturaCompartida(() => libro.leer());
    resolver({ Clases: [[1]] } as Libro);
    expect((await antigua).Clases).toEqual([[1]]);
    expect((await nueva).Clases).toEqual([[3]]);
  });
});

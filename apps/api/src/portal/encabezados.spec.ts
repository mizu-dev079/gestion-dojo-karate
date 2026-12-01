import { estructura } from './estructura.js';
import { LibroPortal } from './libro.js';

function prepararLectura(cambiar: (cabecera: string[]) => void = () => {}) {
  const tablas = Object.keys(estructura) as (keyof typeof estructura)[];
  const cabecera = [...estructura.Postulaciones] as string[];
  cambiar(cabecera);
  const batchUpdate = vi.fn();
  const sheets = {
    spreadsheets: {
      get: vi.fn().mockResolvedValue({
        data: { sheets: tablas.map((title) => ({ properties: { title } })) },
      }),
      values: {
        batchGet: vi.fn().mockResolvedValue({
          data: {
            valueRanges: tablas.map((t) => ({
              values: [t === 'Postulaciones' ? cabecera : [...estructura[t]]],
            })),
          },
        }),
      },
      batchUpdate,
    },
  };
  return { libro: new LibroPortal(sheets as never), batchUpdate };
}

describe('encabezados de Postulaciones', () => {
  it('conserva la lectura de los títulos originales sin escribir en Sheets', async () => {
    const { libro, batchUpdate } = prepararLectura();
    expect((await libro.leer()).Postulaciones).toEqual([]);
    expect(batchUpdate).not.toHaveBeenCalled();
  });

  it('acepta las tres abreviaturas de la hoja actual sin modificar sus encabezados', async () => {
    const { libro, batchUpdate } = prepararLectura((h) => {
      h[3] = 'Fecha nacimiento';
      h[7] = 'Celular apoderado';
      h[8] = 'Correo apoderado';
    });
    expect((await libro.leer()).Postulaciones).toEqual([]);
    expect(batchUpdate).not.toHaveBeenCalled();
  });

  it('rechaza columnas intercambiadas para evitar interpretar teléfonos como correos', async () => {
    const { libro, batchUpdate } = prepararLectura((h) => {
      h[7] = 'Correo apoderado';
      h[8] = 'Celular apoderado';
    });
    await expect(libro.leer()).rejects.toThrow('Revisa los encabezados de Postulaciones');
    expect(batchUpdate).not.toHaveBeenCalled();
  });

  it('rechaza una columna requerida sin encabezado', async () => {
    const { libro } = prepararLectura((h) => {
      h[3] = '';
    });
    await expect(libro.leer()).rejects.toThrow('Revisa los encabezados de Postulaciones');
  });

  it('no admite las abreviaturas en columnas de otro significado', async () => {
    const { libro } = prepararLectura((h) => {
      h[4] = 'Celular apoderado';
    });
    await expect(libro.leer()).rejects.toThrow('Revisa los encabezados de Postulaciones');
  });
});

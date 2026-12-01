import { crearClaveSeguimiento, verificarClaveSeguimiento } from './clave-seguimiento.js';

describe('enlace privado de seguimiento', () => {
  const secreto = 'secreto-de-pruebas-largo-y-exclusivo';
  const fecha = '2026-12-01T12:00:00.123Z';

  it('firma una referencia sin datos del postulante y la conserva tras volver a abrirla', () => {
    const clave = crearClaveSeguimiento(123, fecha, secreto);
    expect(verificarClaveSeguimiento(clave, secreto)).toEqual({
      id: 123,
      fecha: Math.floor(Date.parse(fecha) / 1000),
    });
  });
  it('rechaza cambiar el ID conservando la firma de otro enlace', () => {
    const clave = crearClaveSeguimiento(123, fecha, secreto);
    const [contenido, firma] = clave.split('.');
    const datos = JSON.parse(Buffer.from(contenido, 'base64url').toString());
    datos.id = 124;
    const alterada = `${Buffer.from(JSON.stringify(datos)).toString('base64url')}.${firma}`;
    expect(() => verificarClaveSeguimiento(alterada, secreto)).toThrow('no es válido');
  });
  it('invalida el enlace si se cambia el secreto del servidor', () => {
    const clave = crearClaveSeguimiento(123, fecha, secreto);
    expect(() => verificarClaveSeguimiento(clave, 'otro-secreto')).toThrow('no es válido');
  });
  it.each([undefined, '', 'SOL-123', '123', 'x'.repeat(301), 'a.b'])(
    'rechaza un número público o una clave malformada: %s',
    (clave) => {
      expect(() => verificarClaveSeguimiento(clave, secreto)).toThrow('no es válido');
    },
  );
});

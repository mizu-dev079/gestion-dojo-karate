import type { ClaseDto, PostulacionDto } from '@dojo/shared';
import { ClasesService } from './clases.service.js';
import { CrearPostulacionDto } from './dto/crear-postulacion.dto.js';
import { ClasesRepository } from './repositories/clases.repository.js';
import { PostulacionesRepository } from './repositories/postulaciones.repository.js';

describe('Postulaciones y cupos', () => {
  let service: ClasesService;
  let clase: ClaseDto;
  let postulaciones: PostulacionDto[];
  let datos: CrearPostulacionDto;
  let guardar: ReturnType<typeof vi.fn>;
  let actualizarEstado: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-27T17:00:00Z'));
    clase = {
      id: 1,
      nivel: 'Principiante',
      sede: 'Centro',
      profesor: 'Ana',
      frecuencia: ['Lunes'],
      horaInicio: '09:00',
      horaFin: '10:00',
      tarifa: 100,
      cupos: 1,
      cuposDisponibles: 1,
      fechaInicio: '2026-10-01',
      fechaFin: '2026-10-31',
      duracion: '1 mes',
    };
    postulaciones = [];
    datos = {
      claseId: 1,
      nombre: 'Alumno Ejemplo',
      telefono: '999888111',
      correo: 'alumno@example.com',
      fechaNacimiento: '2000-01-01',
      consentimiento: true,
    };
    guardar = vi.fn(async (postulacion: PostulacionDto) => {
      postulaciones.push(postulacion);
      return postulacion;
    });
    actualizarEstado = vi.fn(async (id: number, estado: string) => {
      const postulacion = postulaciones.find((item) => item.id === id);
      if (postulacion) postulacion.estado = estado;
    });
    service = new ClasesService(
      {
        obtenerTodas: vi.fn(async () => [clase]),
        actualizarCuposDisponibles: vi.fn(),
      } as unknown as ClasesRepository,
      {
        obtenerTodas: vi.fn(async () => postulaciones),
        guardar,
        actualizarEstado,
      } as unknown as PostulacionesRepository,
    );
  });
  afterEach(() => vi.useRealTimers());

  it('guarda pendiente, con datos de la clase y constancia del consentimiento, sin devolver datos personales', async () => {
    const respuesta = await service.crearPostulacion(datos);
    expect(respuesta).toEqual({
      id: expect.any(Number),
      estado: 'pendiente',
      seguimiento: expect.any(String),
      mensaje: expect.any(String),
    });
    expect(postulaciones[0]).toMatchObject({
      nivel: clase.nivel,
      estado: 'pendiente',
      consentimientoVersion: '2026-10-27',
      consentimientoFecha: '2026-10-27T17:00:00.000Z',
    });
  });
  it.each([
    ['pendiente', 'pendiente'],
    ['aceptado', 'aceptado'],
    ['aprobado', 'aceptado'],
    ['rechazado', 'rechazado'],
    ['ignorado', 'cerrado'],
  ])('el enlace consulta el estado actual %s con el resumen público', async (actual, visible) => {
    const respuesta = await service.crearPostulacion(datos);
    postulaciones[0].estado = actual;
    const seguimiento = await service.obtenerSeguimiento(respuesta.seguimiento);
    expect(seguimiento).toEqual({
      id: respuesta.id,
      estado: visible,
      fechaPostulacion: postulaciones[0].fechaPostulacion,
      postulante: { nombre: datos.nombre, menorDeEdad: false, apoderado: null },
      clase: {
        nombre: clase.nivel,
        turno: '',
        frecuencia: clase.frecuencia,
        horaInicio: clase.horaInicio,
        horaFin: clase.horaFin,
        sede: clase.sede,
      },
    });
    expect(guardar).toHaveBeenCalledTimes(1);
    expect(actualizarEstado).not.toHaveBeenCalled();
  });
  it.each(['SOL-', 'sol-', ''])(
    'consulta por número con prefijo %s y devuelve solo el resumen',
    async (prefijo) => {
      const respuesta = await service.crearPostulacion(datos);
      const resultado = await service.obtenerSeguimientoPorNumero(` ${prefijo}${respuesta.id} `);
      expect(resultado).toMatchObject({
        id: respuesta.id,
        postulante: { nombre: datos.nombre, menorDeEdad: false, apoderado: null },
      });
      expect(Object.keys(resultado).sort()).toEqual([
        'clase',
        'estado',
        'fechaPostulacion',
        'id',
        'postulante',
      ]);
      expect(JSON.stringify(resultado)).not.toContain(datos.correo);
      expect(JSON.stringify(resultado)).not.toContain(datos.telefono);
      expect(guardar).toHaveBeenCalledTimes(1);
    },
  );
  it.each([
    ['2008-10-28', true],
    ['2008-10-27', false],
    ['2008-10-26', false],
  ])('oculta el nombre según la mayoría de edad para %s', async (nacimiento, menor) => {
    const respuesta = await service.crearPostulacion({
      ...datos,
      nombre: 'Lucía Pérez',
      fechaNacimiento: nacimiento,
      nombreCompletoApoderado: 'Ana Torres',
      correoApoderado: 'ana@example.com',
      telefonoApoderado: '999888777',
    });
    const resultado = await service.obtenerSeguimientoPorNumero(`SOL-${respuesta.id}`);
    expect(resultado.postulante).toEqual({
      nombre: menor ? 'L*** P***' : 'Lucía Pérez',
      menorDeEdad: menor,
      apoderado: menor ? 'Ana Torres' : null,
    });
    if (menor) expect(JSON.stringify(resultado)).not.toContain('Lucía Pérez');
    for (const privado of [nacimiento, 'ana@example.com', '999888777'])
      expect(JSON.stringify(resultado)).not.toContain(privado);
  });
  it('no publica registros de origen manual ni solicitudes inexistentes', async () => {
    const respuesta = await service.crearPostulacion(datos);
    postulaciones[0].origen = 'manual';
    await expect(service.obtenerSeguimientoPorNumero(String(respuesta.id))).rejects.toMatchObject({
      status: 404,
    });
    await expect(service.obtenerSeguimientoPorNumero('SOL-1')).rejects.toMatchObject({
      status: 404,
    });
  });
  it.each(['', 'SOL-', 'abc', '-1', '0', '1.2', '1e3', '9007199254740992'])(
    'rechaza el número inválido %s',
    async (numero) => {
      await expect(service.obtenerSeguimientoPorNumero(numero)).rejects.toMatchObject({
        status: 400,
      });
    },
  );
  it('un enlace no permite consultar un registro recreado con el mismo ID', async () => {
    const respuesta = await service.crearPostulacion(datos);
    postulaciones[0].fechaPostulacion = '2026-10-28T17:00:00.000Z';
    await expect(service.obtenerSeguimiento(respuesta.seguimiento)).rejects.toMatchObject({
      status: 404,
    });
  });
  it('no permite consultar una postulación eliminada', async () => {
    const respuesta = await service.crearPostulacion(datos);
    postulaciones.length = 0;
    await expect(service.obtenerSeguimiento(respuesta.seguimiento)).rejects.toMatchObject({
      status: 404,
    });
  });
  it('admite postulaciones de un grupo permanente sin fechas de inicio ni fin', async () => {
    clase.fechaInicio = '';
    clase.fechaFin = '';
    clase.duracion = '';
    await expect(service.crearPostulacion(datos)).resolves.toMatchObject({ estado: 'pendiente' });
    expect(guardar).toHaveBeenCalledTimes(1);
  });
  it('conserva el control de cupos en grupos permanentes', async () => {
    clase.fechaInicio = '';
    clase.fechaFin = '';
    clase.cupos = 0;
    await expect(service.crearPostulacion(datos)).rejects.toThrow('cupos');
    expect(guardar).not.toHaveBeenCalled();
  });
  it('rechaza clases inexistentes', async () => {
    await expect(service.crearPostulacion({ ...datos, claseId: 2 })).rejects.toMatchObject({
      status: 404,
    });
    expect(guardar).not.toHaveBeenCalled();
  });
  it('permite postular el 27 de octubre a una clase que empieza el 31', async () => {
    clase.fechaInicio = '2026-10-31';
    clase.fechaFin = '2026-11-30';
    await expect(service.crearPostulacion(datos)).resolves.toMatchObject({ estado: 'pendiente' });
    expect(guardar).toHaveBeenCalledTimes(1);
  });
  it('rechaza postulaciones después de la fecha de fin', async () => {
    vi.setSystemTime(new Date('2026-11-01T17:00:00Z'));
    await expect(service.crearPostulacion(datos)).rejects.toThrow('ya finalizó');
    expect(guardar).not.toHaveBeenCalled();
  });
  it.each([{ fechaInicio: '' }, { fechaFin: '' }, { fechaInicio: '2026-11-30' }])(
    'rechaza fechas incompletas o invertidas: %j',
    async (cambio) => {
      Object.assign(clase, cambio);
      await expect(service.crearPostulacion(datos)).rejects.toThrow('fechas válidas');
      expect(guardar).not.toHaveBeenCalled();
    },
  );
  it('mantiene el control de cupos para clases que aún no empiezan', async () => {
    clase.fechaInicio = '2026-10-31';
    clase.cupos = 0;
    await expect(service.crearPostulacion(datos)).rejects.toThrow('no tiene cupos');
    expect(guardar).not.toHaveBeenCalled();
  });
  it('usa el día en Perú en el límite de medianoche UTC', async () => {
    vi.setSystemTime(new Date('2026-11-01T02:00:00Z'));
    await expect(service.crearPostulacion(datos)).resolves.toMatchObject({ estado: 'pendiente' });
  });
  it('rechaza cuando los aceptados ocupan todos los cupos, aunque la celda esté desactualizada', async () => {
    await service.crearPostulacion(datos);
    postulaciones[0].estado = 'aprobado';
    await expect(
      service.crearPostulacion({ ...datos, correo: 'otro@example.com' }),
    ).rejects.toThrow('no tiene cupos');
    expect(guardar).toHaveBeenCalledTimes(1);
  });
  it('permite pendientes sin reservar la vacante y crea IDs distintos en el mismo milisegundo', async () => {
    await service.crearPostulacion(datos);
    await service.crearPostulacion({ ...datos, correo: 'otro@example.com' });
    expect(postulaciones).toHaveLength(2);
    expect(postulaciones[0].id).not.toBe(postulaciones[1].id);
    expect((await service.obtenerClase(1)).cuposDisponibles).toBe(1);
  });
  it('rechaza correos duplicados ignorando espacios y mayúsculas', async () => {
    await service.crearPostulacion(datos);
    await expect(
      service.crearPostulacion({ ...datos, correo: ' ALUMNO@EXAMPLE.COM ' }),
    ).rejects.toMatchObject({ status: 409 });
    expect(guardar).toHaveBeenCalledTimes(1);
  });
  it('serializa envíos simultáneos del mismo correo', async () => {
    const resultados = await Promise.allSettled([
      service.crearPostulacion(datos),
      service.crearPostulacion(datos),
    ]);
    expect(resultados.filter((item) => item.status === 'fulfilled')).toHaveLength(1);
    expect(guardar).toHaveBeenCalledTimes(1);
  });
  it('libera la cola si Sheets falla y permite reintentar', async () => {
    guardar.mockRejectedValueOnce(new Error('Sheets no disponible'));
    await expect(service.crearPostulacion(datos)).rejects.toThrow('Sheets no disponible');
    await expect(service.crearPostulacion(datos)).resolves.toMatchObject({ estado: 'pendiente' });
  });
  it.each(['2027-01-01', '1900-01-01'])(
    'rechaza nacimiento fuera del rango: %s',
    async (fechaNacimiento) => {
      await expect(service.crearPostulacion({ ...datos, fechaNacimiento })).rejects.toThrow(
        '0 a 100 años',
      );
    },
  );
  it('exige apoderado para menores y permite el día del cumpleaños 18', async () => {
    await expect(
      service.crearPostulacion({ ...datos, fechaNacimiento: '2008-10-28' }),
    ).rejects.toThrow('apoderado');
    await expect(
      service.crearPostulacion({ ...datos, fechaNacimiento: '2008-10-27' }),
    ).resolves.toMatchObject({ estado: 'pendiente' });
  });
  it('guarda los datos del apoderado de un menor', async () => {
    await service.crearPostulacion({
      ...datos,
      fechaNacimiento: '2015-01-01',
      nombreCompletoApoderado: 'Apoderado Ejemplo',
      correoApoderado: 'apoderado@example.com',
      telefonoApoderado: '999888222',
    });
    expect(postulaciones[0].correoApoderado).toBe('apoderado@example.com');
  });
  it('impide aceptar dos postulaciones simultáneas para la última vacante', async () => {
    const primera = await service.crearPostulacion(datos);
    const segunda = await service.crearPostulacion({ ...datos, correo: 'otro@example.com' });
    const resultados = await Promise.allSettled([
      service.actualizarEstadoPostulacion(primera.id, 'aceptado'),
      service.actualizarEstadoPostulacion(segunda.id, 'aprobado'),
    ]);
    expect(resultados.filter((item) => item.status === 'fulfilled')).toHaveLength(1);
    expect(actualizarEstado).toHaveBeenCalledTimes(1);
    expect((await service.obtenerClase(1)).cuposDisponibles).toBe(0);
  });
  it('con tres cupos, un aceptado y un pendiente conserva dos vacantes; aceptar el segundo deja una', async () => {
    clase.cupos = 3;
    const primera = await service.crearPostulacion(datos);
    const segunda = await service.crearPostulacion({ ...datos, correo: 'segundo@example.com' });
    await service.actualizarEstadoPostulacion(primera.id, 'aceptado');
    expect((await service.obtenerClase(1)).cuposDisponibles).toBe(2);
    expect(postulaciones.find((item) => item.id === segunda.id)?.estado).toBe('pendiente');
    await service.actualizarEstadoPostulacion(segunda.id, 'aceptado');
    expect((await service.obtenerClase(1)).cuposDisponibles).toBe(1);
  });
  it('cambiar aceptado a aprobado no requiere una vacante adicional y rechazar libera la vacante', async () => {
    const primera = await service.crearPostulacion(datos);
    await service.actualizarEstadoPostulacion(primera.id, 'aceptado');
    await service.actualizarEstadoPostulacion(primera.id, 'aprobado');
    await service.actualizarEstadoPostulacion(primera.id, 'rechazado');
    expect((await service.obtenerClase(1)).cuposDisponibles).toBe(1);
  });
  it('rechaza estados desconocidos', async () => {
    await expect(service.actualizarEstadoPostulacion(1, 'inventado')).rejects.toMatchObject({
      status: 400,
    });
    expect(actualizarEstado).not.toHaveBeenCalled();
  });
});

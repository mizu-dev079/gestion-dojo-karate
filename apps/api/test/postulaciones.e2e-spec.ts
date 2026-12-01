import type { PostulacionDto } from '@dojo/shared';
import type { INestApplication } from '@nestjs/common';
import { ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { ClasesRepository } from '../src/clases/repositories/clases.repository.js';
import { PostulacionesRepository } from '../src/clases/repositories/postulaciones.repository.js';

describe('Postulación pública (HTTP, repositorios simulados)', () => {
  let app: INestApplication;
  const guardar = vi.fn();
  let inicio: string;
  let fin: string;
  let cupos: number;
  let postulaciones: PostulacionDto[];
  const obtenerTodas = vi.fn();
  const datos = {
    claseId: 1,
    nombre: 'Alumno Ejemplo',
    telefono: '999888111',
    correo: 'alumno@example.com',
    fechaNacimiento: '2000-01-01',
    consentimiento: true,
  };
  beforeEach(async () => {
    inicio = '2020-01-01';
    fin = '2099-12-31';
    cupos = 3;
    postulaciones = [];
    obtenerTodas.mockReset().mockImplementation(async () => postulaciones);
    guardar.mockReset().mockImplementation(async (valor) => {
      postulaciones.push(valor);
      return valor;
    });
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ClasesRepository)
      .useValue({
        obtenerTodas: async () => [
          {
            id: 1,
            nivel: 'Principiante',
            sede: 'Centro',
            profesor: 'Ana',
            frecuencia: ['Lunes'],
            horaInicio: '09:00',
            horaFin: '10:00',
            cupos,
            fechaInicio: inicio,
            fechaFin: fin,
          },
        ],
      })
      .overrideProvider(PostulacionesRepository)
      .useValue({ obtenerTodas, guardar })
      .compile();
    app = modulo.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });
  afterEach(async () => {
    await app?.close();
  });

  it('acepta sin sesión, normaliza y descarta estado y atributos de la clase enviados por el cliente', async () => {
    const respuesta = await request(app.getHttpServer())
      .post('/clases/postulaciones')
      .send({
        ...datos,
        nombre: '  Alumno Ejemplo ',
        correo: ' ALUMNO@EXAMPLE.COM ',
        estado: 'aceptado',
        nivel: 'Falso',
      })
      .expect(201);
    expect(guardar).toHaveBeenCalledWith(
      expect.objectContaining({
        nombre: 'Alumno Ejemplo',
        correo: 'alumno@example.com',
        nivel: 'Principiante',
        estado: 'pendiente',
      }),
    );
    expect(respuesta.body).not.toHaveProperty('correo');
  });
  it('recibe postulaciones antes de que empiece la clase', async () => {
    inicio = '2099-10-31';
    await request(app.getHttpServer()).post('/clases/postulaciones').send(datos).expect(201);
    expect(guardar).toHaveBeenCalledWith(expect.objectContaining({ estado: 'pendiente' }));
  });
  it('devuelve un enlace privado y permite volver a consultar una decisión sin sesión', async () => {
    const creada = await request(app.getHttpServer())
      .post('/clases/postulaciones')
      .send(datos)
      .expect(201);
    expect(creada.headers['cache-control']).toBe('no-store');
    const clave = creada.body.seguimiento;
    const consultar = () =>
      request(app.getHttpServer())
        .get('/clases/postulaciones/seguimiento')
        .set('X-Seguimiento', clave);
    const pendiente = await consultar().expect(200);
    expect(pendiente.headers['cache-control']).toBe('no-store');
    expect(pendiente.body.estado).toBe('pendiente');
    postulaciones[0].estado = 'aceptado';
    const aceptada = await consultar().expect(200);
    expect(aceptada.body.estado).toBe('aceptado');
    expect(aceptada.body).not.toHaveProperty('correo');
    expect(aceptada.body).not.toHaveProperty('nombre');
    expect(aceptada.body).not.toHaveProperty('nombreCompletoApoderado');
    expect(guardar).toHaveBeenCalledTimes(1);
    await request(app.getHttpServer()).get('/clases/postulaciones').expect(401);
  });
  it('consulta por número sin sesión, oculta al menor y muestra únicamente el nombre del apoderado', async () => {
    const creada = await request(app.getHttpServer())
      .post('/clases/postulaciones')
      .send({
        ...datos,
        nombre: 'Niño Ejemplo',
        fechaNacimiento: '2020-01-01',
        nombreCompletoApoderado: 'Andrea Torres',
        correoApoderado: 'andrea@example.com',
        telefonoApoderado: '999888777',
      })
      .expect(201);
    const consulta = await request(app.getHttpServer())
      .get('/clases/postulaciones/seguimiento')
      .query({ solicitud: `SOL-${creada.body.id}` })
      .expect(200);
    expect(consulta.headers['cache-control']).toBe('no-store');
    expect(consulta.body.postulante).toEqual({
      nombre: 'N*** E***',
      menorDeEdad: true,
      apoderado: 'Andrea Torres',
    });
    expect(Object.keys(consulta.body).sort()).toEqual([
      'clase',
      'estado',
      'fechaPostulacion',
      'id',
      'postulante',
    ]);
    for (const privado of ['Niño Ejemplo', 'andrea@example.com', '999888777', '2020-01-01'])
      expect(JSON.stringify(consulta.body)).not.toContain(privado);
    await request(app.getHttpServer()).get('/clases/postulaciones').expect(401);
  });
  it('rechaza consultas por número de solicitud o clave alterada antes de leer el repositorio', async () => {
    const creada = await request(app.getHttpServer()).post('/clases/postulaciones').send(datos);
    obtenerTodas.mockClear();
    for (const clave of [undefined, `SOL-${creada.body.id}`, `x${creada.body.seguimiento}`]) {
      let consulta = request(app.getHttpServer()).get('/clases/postulaciones/seguimiento');
      if (clave) consulta = consulta.set('X-Seguimiento', clave);
      await consulta.expect(404);
    }
    expect(obtenerTodas).not.toHaveBeenCalled();
  });
  it('permite consultar sin límite de intentos y conserva el límite de envío', async () => {
    for (let i = 0; i < 35; i++)
      await request(app.getHttpServer())
        .get('/clases/postulaciones/seguimiento?solicitud=SOL-1')
        .expect(404);
    await request(app.getHttpServer()).post('/clases/postulaciones').send(datos).expect(201);
  });
  it('mantiene cerrada una clase finalizada', async () => {
    fin = '2020-01-31';
    await request(app.getHttpServer()).post('/clases/postulaciones').send(datos).expect(400);
    expect(guardar).not.toHaveBeenCalled();
  });
  it('no permite preinscribirse sin cupos', async () => {
    inicio = '2099-10-31';
    cupos = 0;
    await request(app.getHttpServer()).post('/clases/postulaciones').send(datos).expect(409);
    expect(guardar).not.toHaveBeenCalled();
  });
  it.each([
    { correo: 'invalido' },
    { nombre: '  ' },
    { telefono: '123' },
    { telefono: 999888111 },
    { fechaNacimiento: '2026-02-30' },
    { fechaNacimiento: 'no-es-fecha' },
    { claseId: -1 },
    { claseId: '1' },
    { claseId: 1.5 },
    { consentimiento: false },
    { consentimiento: 'true' },
    { consentimiento: null },
    { nombreCompletoApoderado: 'A', fechaNacimiento: '2020-01-01' },
  ])('rechaza campos inválidos antes de escribir: %j', async (cambio) => {
    await request(app.getHttpServer())
      .post('/clases/postulaciones')
      .send({ ...datos, ...cambio })
      .expect(400);
    expect(guardar).not.toHaveBeenCalled();
  });
  it('exige consentimiento incluso si el campo se omite', async () => {
    const { consentimiento: _, ...sinConsentimiento } = datos;
    await request(app.getHttpServer())
      .post('/clases/postulaciones')
      .send(sinConsentimiento)
      .expect(400);
    expect(guardar).not.toHaveBeenCalled();
  });
  it('responde 400 para menores sin apoderado y 404 para clases inexistentes', async () => {
    await request(app.getHttpServer())
      .post('/clases/postulaciones')
      .send({ ...datos, fechaNacimiento: '2020-01-01' })
      .expect(400);
    await request(app.getHttpServer())
      .post('/clases/postulaciones')
      .send({ ...datos, claseId: 2 })
      .expect(404);
    expect(guardar).not.toHaveBeenCalled();
  });
  it('limita a 5 intentos en 15 minutos, incluye Retry-After e ignora un X-Forwarded-For falsificado', async () => {
    for (let intento = 0; intento < 5; intento++) {
      await request(app.getHttpServer()).post('/clases/postulaciones').send({}).expect(400);
    }
    const respuesta = await request(app.getHttpServer())
      .post('/clases/postulaciones')
      .set('X-Forwarded-For', '203.0.113.2')
      .send(datos)
      .expect(429);
    expect(Number(respuesta.headers['retry-after'])).toBeGreaterThan(0);
    expect(guardar).not.toHaveBeenCalled();
  });
});

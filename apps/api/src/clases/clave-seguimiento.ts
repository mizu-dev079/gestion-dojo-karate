import { createHmac, timingSafeEqual } from 'node:crypto';
import { NotFoundException } from '@nestjs/common';

const firmar = (contenido: string, secreto: string) =>
  createHmac('sha256', secreto).update(`postulacion-seguimiento:v1:${contenido}`).digest();

/** Vincula el enlace al registro y su fecha sin guardar claves ni datos personales en Sheets. */
export function crearClaveSeguimiento(id: number, fecha: string, secreto: string) {
  const contenido = Buffer.from(
    JSON.stringify({ id, fecha: Math.floor(Date.parse(fecha) / 1000) }),
  ).toString('base64url');
  return `${contenido}.${firmar(contenido, secreto).toString('base64url')}`;
}

export function verificarClaveSeguimiento(clave: string | undefined, secreto: string) {
  const invalida = () => new NotFoundException('El enlace de seguimiento no es válido.');
  if (typeof clave !== 'string' || clave.length > 300 || !/^[\w-]+\.[\w-]{43}$/.test(clave))
    throw invalida();
  const [contenido, firma] = clave.split('.');
  const recibida = Buffer.from(firma, 'base64url');
  const esperada = firmar(contenido, secreto);
  if (recibida.length !== esperada.length || !timingSafeEqual(recibida, esperada)) throw invalida();
  try {
    const datos = JSON.parse(Buffer.from(contenido, 'base64url').toString('utf8'));
    if (
      !Number.isSafeInteger(datos.id) ||
      datos.id <= 0 ||
      !Number.isSafeInteger(datos.fecha) ||
      datos.fecha <= 0
    )
      throw invalida();
    return { id: datos.id as number, fecha: datos.fecha as number };
  } catch {
    throw invalida();
  }
}

import { useEffect, useState } from 'react';
import { API_URL, leerRespuesta } from '../../lib/api.js';
import { etiquetaTurno } from '../../lib/clases.js';
import CopiarEnlace from '../CopiarEnlace.jsx';
import ImagenClase from '../ImagenClase.jsx';
import MarcaDojo from '../MarcaDojo.jsx';
import IconoPerfil from '../perfiles/IconoPerfil.jsx';

const estados = {
  pendiente: {
    titulo: 'Pendiente de revisión',
    mensaje: 'El dojo revisará tu solicitud. Todavía no tienes una vacante confirmada.',
    icono: 'historial',
  },
  aceptado: {
    titulo: 'Postulación aceptada',
    mensaje: 'El dojo aceptó tu postulación y coordinará contigo los siguientes pasos.',
    icono: 'presente',
  },
  rechazado: {
    titulo: 'Postulación no aceptada',
    mensaje: 'Contacta con el dojo si necesitas información sobre el resultado.',
    icono: 'ayuda',
  },
  cerrado: {
    titulo: 'Postulación cerrada',
    mensaje: 'Esta postulación ya no está activa. Contacta con el dojo si necesitas información.',
    icono: 'historial',
  },
};

function fechaEnvio(fecha) {
  const valor = new Date(fecha);
  if (Number.isNaN(valor.getTime())) return '';
  return new Intl.DateTimeFormat('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'America/Lima',
  })
    .format(valor)
    .replaceAll('/', '-');
}

export default function MiPostulacion() {
  const [clave, setClave] = useState(null);
  const [enlace, setEnlace] = useState('');
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(true);
  const [consulta, setConsulta] = useState(0);

  useEffect(() => {
    const leerEnlace = () => {
      setClave(new URLSearchParams(window.location.hash.slice(1)).get('clave') ?? '');
      setEnlace(window.location.href);
      setDatos(null);
    };
    leerEnlace();
    window.addEventListener('hashchange', leerEnlace);
    return () => window.removeEventListener('hashchange', leerEnlace);
  }, []);

  useEffect(() => {
    if (clave === null) return;
    if (!clave) {
      setError('Abre el enlace personal que recibiste al enviar tu postulación.');
      setCargando(false);
      return;
    }
    const controller = new AbortController();
    async function cargar() {
      setCargando(true);
      setError('');
      try {
        const respuesta = await fetch(`${API_URL}/clases/postulaciones/seguimiento`, {
          headers: { 'X-Seguimiento': clave },
          cache: consulta > 0 ? 'reload' : 'no-store',
          signal: controller.signal,
          referrerPolicy: 'no-referrer',
        });
        const resultado = await leerRespuesta(respuesta, 'No se pudo consultar tu postulación.');
        if (!estados[resultado.estado] || !resultado.clase)
          throw new Error('No se pudo consultar tu postulación.');
        setDatos(resultado);
      } catch (error) {
        if (controller.signal.aborted) return;
        setError(
          error instanceof TypeError
            ? 'No hay conexión. Comprueba tu conexión y vuelve a intentarlo.'
            : error.message,
        );
      } finally {
        if (!controller.signal.aborted) setCargando(false);
      }
    }
    cargar();
    return () => controller.abort();
  }, [clave, consulta]);

  const estado = datos && estados[datos.estado];
  const clase = datos?.clase;
  const turno = clase && etiquetaTurno({ ...clase, nivel: clase.nombre });
  const pasoActual = datos?.estado === 'pendiente' ? 1 : 2;

  return (
    <main className="seguimiento-publico mx-auto min-h-dvh w-full max-w-xl space-y-5 px-4 py-6 sm:py-10">
      <header>
        <MarcaDojo />
        <h1 className="mt-5 text-2xl font-bold tracking-tight text-gray-900">Mi postulación</h1>
      </header>
      {cargando && !datos && <p role="status">Consultando tu postulación…</p>}
      {error && (
        <div role="alert" className="rounded-2xl border border-gray-200 bg-white p-5 text-sm">
          <p>{error}</p>
          {clave && (
            <button
              type="button"
              disabled={cargando}
              onClick={() => setConsulta((valor) => valor + 1)}
              className="mt-3 min-h-11 cursor-pointer font-semibold underline disabled:opacity-50"
            >
              Reintentar
            </button>
          )}
        </div>
      )}
      {datos && (
        <section className="space-y-6 rounded-3xl border border-gray-200 bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="break-all font-mono text-sm font-semibold text-gray-900">
              SOL-{datos.id}
            </p>
            <p className="text-xs text-gray-500">Enviada el {fechaEnvio(datos.fechaPostulacion)}</p>
          </div>
          <div role="status" aria-live="polite">
            <span className="mb-3 inline-flex rounded-xl bg-gray-100 p-3 text-gray-700">
              <IconoPerfil nombre={estado.icono} size={24} />
            </span>
            <h2 className="text-xl font-bold text-gray-900">{estado.titulo}</h2>
            <p className="mt-2 text-sm leading-6 text-gray-600">{estado.mensaje}</p>
            {error && <p className="mt-2 text-xs text-gray-500">Estado de la última consulta.</p>}
          </div>
          <ol className="grid grid-cols-3 gap-2" aria-label="Avance de la postulación">
            {['Enviada', 'Revisión', 'Resultado'].map((paso, indice) => (
              <li
                key={paso}
                aria-current={indice === pasoActual ? 'step' : undefined}
                className={`border-t-2 pt-2 text-xs ${indice <= pasoActual ? 'border-gray-900 font-semibold text-gray-900' : 'border-gray-200 text-gray-500'}`}
              >
                {paso}
              </li>
            ))}
          </ol>
          <div className="flex items-start justify-between gap-3 border-t border-gray-100 pt-5">
            <div className="min-w-0 space-y-1 text-sm text-gray-600">
              <h3 className="text-base font-bold text-gray-900">{clase.nombre}</h3>
              {turno !== 'Horario' && <p>{turno}</p>}
              <p>{clase.frecuencia?.join(', ')}</p>
              <p>
                {clase.horaInicio}–{clase.horaFin}
              </p>
              <p>{clase.sede}</p>
            </div>
            <div className="shrink-0 [&>div]:m-0">
              <ImagenClase nombre={clase.nombre} compacta />
            </div>
          </div>
          <button
            type="button"
            onClick={() => setConsulta((valor) => valor + 1)}
            disabled={cargando}
            className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 font-semibold text-gray-800 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-900 disabled:opacity-50"
          >
            <IconoPerfil nombre="actualizar" size={18} />
            {cargando ? 'Actualizando…' : 'Actualizar estado'}
          </button>
        </section>
      )}
      {datos && (
        <section className="rounded-2xl bg-white p-5">
          <CopiarEnlace enlace={enlace} etiqueta="Tu enlace de seguimiento" />
          <p className="mt-2 text-xs leading-5 text-gray-500">
            Guárdalo para volver a consultar. Es personal: no lo compartas.
          </p>
        </section>
      )}
    </main>
  );
}

import { useEffect, useRef, useState } from 'react';
import { API_URL } from '../../lib/api.js';
import { etiquetaTurno } from '../../lib/clases.js';
import CopiarEnlace from '../CopiarEnlace.jsx';
import ImagenClase from '../ImagenClase.jsx';
import IndicadorCupos from '../IndicadorCupos.jsx';
import MarcaDojo from '../MarcaDojo.jsx';
import SelectorClaseTurno from '../SelectorClaseTurno.jsx';

const fechaEnLima = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Lima',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
const campo =
  'mt-2 block box-border min-h-12 w-full min-w-0 max-w-full rounded-xl border border-dojo-100 bg-white px-3 py-2 text-base text-gray-900 outline-none focus:border-dojo-600 focus:ring-2 focus:ring-dojo-200 disabled:bg-gray-100';

const fechaEnEspanol = (fecha) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha ?? '')) return 'fecha por confirmar';
  const valor = new Date(`${fecha}T12:00:00Z`);
  if (Number.isNaN(valor.getTime())) return 'fecha por confirmar';
  return new Intl.DateTimeFormat('es-PE', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
    .format(valor)
    .replace(/ de (\d{4})$/, ' del $1');
};

export default function FormularioPostulacion() {
  const [clase, setClase] = useState(null);
  const [turnos, setTurnos] = useState([]);
  const [claseInicial, setClaseInicial] = useState('');
  const [cargando, setCargando] = useState(true);
  const [errorClase, setErrorClase] = useState('');
  const [errorEnvio, setErrorEnvio] = useState('');
  const [fechaNacimiento, setFechaNacimiento] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [solicitud, setSolicitud] = useState(null);
  const [enlaceSeguimiento, setEnlaceSeguimiento] = useState('');
  const [reintento, setReintento] = useState(0);
  const bloqueo = useRef(false);
  const aviso = useRef(null);
  const confirmacion = useRef(null);
  const avisoDatos = useRef(null);
  const hoy = fechaEnLima();
  const fechaMinima = new Date(`${hoy}T12:00:00Z`);
  fechaMinima.setUTCFullYear(fechaMinima.getUTCFullYear() - 101);
  fechaMinima.setUTCDate(fechaMinima.getUTCDate() + 1);
  let edad = Number(hoy.slice(0, 4)) - Number(fechaNacimiento.slice(0, 4));
  if (hoy.slice(5) < fechaNacimiento.slice(5)) edad -= 1;
  const esMenor = Boolean(fechaNacimiento) && edad < 18;
  const permanente = clase && !clase.fechaInicio && !clase.fechaFin;
  const convocatoriaAbierta =
    permanente ||
    (clase?.fechaInicio &&
      clase.fechaFin &&
      clase.fechaInicio <= clase.fechaFin &&
      hoy <= clase.fechaFin);
  const sinCupos = clase && clase.cuposDisponibles <= 0;
  const habilitado = Boolean(
    convocatoriaAbierta &&
      !sinCupos &&
      !cargando &&
      clase?.estado !== 'Inactiva' &&
      clase?.configurado !== false,
  );

  useEffect(() => {
    const controller = new AbortController();
    async function cargar() {
      setCargando(true);
      setErrorClase('');
      try {
        const id = new URLSearchParams(window.location.search).get('clase');
        const respuestaCatalogo = await fetch(`${API_URL}/clases/catalogo`, {
          signal: controller.signal,
          cache: 'no-store',
        });
        if (respuestaCatalogo.ok) {
          const catalogo = await respuestaCatalogo.json();
          if (catalogo.preparado) {
            const todos = catalogo.clases.flatMap((c) => c.turnos);
            const destino = new URLSearchParams(window.location.search).get('turno');
            const grupo = id ? catalogo.clases.find((c) => String(c.id) === String(id)) : null;
            if (id && !grupo) throw new Error('Esta clase ya no existe o el enlace no es válido.');
            const elegido = destino
              ? todos.find(
                  (t) => String(t.id) === destino && (!grupo || t.claseBaseId === grupo.id),
                )
              : grupo?.turnos.length === 1
                ? grupo.turnos[0]
                : null;
            if (destino && !elegido)
              throw new Error('El turno no corresponde a la clase del enlace.');
            setClaseInicial(id ?? '');
            setTurnos(todos);
            setClase(elegido);
            return;
          }
        }
        if (!id)
          throw new Error('Abre el enlace o escanea el QR de la clase a la que deseas postular.');
        const respuesta = await fetch(`${API_URL}/clases/${encodeURIComponent(id)}`, {
          signal: controller.signal,
          cache: reintento > 0 ? 'reload' : 'default',
        });
        if (respuesta.status === 404)
          throw new Error('Esta clase ya no existe o el enlace no es válido.');
        if (!respuesta.ok) throw new Error('No se pudo cargar la clase. Intenta de nuevo.');
        setClase(await respuesta.json());
      } catch (error) {
        if (controller.signal.aborted) return;
        setClase(null);
        setErrorClase(
          error instanceof TypeError
            ? 'No hay conexión con el servidor. Comprueba tu conexión e intenta de nuevo.'
            : error.message,
        );
      } finally {
        if (!controller.signal.aborted) setCargando(false);
      }
    }
    cargar();
    return () => controller.abort();
  }, [reintento]);

  useEffect(() => {
    if (errorEnvio) aviso.current?.focus();
  }, [errorEnvio]);
  useEffect(() => {
    if (enviado) confirmacion.current?.focus();
  }, [enviado]);

  async function enviar(event) {
    event.preventDefault();
    if (!habilitado || bloqueo.current) return;
    bloqueo.current = true;
    setEnviando(true);
    setErrorEnvio('');
    const datos = Object.fromEntries(new FormData(event.currentTarget));
    try {
      const respuesta = await fetch(`${API_URL}/clases/postulaciones`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...datos,
          claseId: clase.claseBaseId ?? clase.id,
          ...(clase.turnoId !== undefined ? { turnoId: clase.id } : {}),
          consentimiento: datos.consentimiento === 'on',
        }),
      });
      if (!respuesta.ok) {
        const detalle = await respuesta.json().catch(() => ({}));
        const mensaje = Array.isArray(detalle.message)
          ? detalle.message.join(' ')
          : detalle.message;
        throw new Error(
          respuesta.status >= 500
            ? 'No pudimos guardar tu postulación. Intenta de nuevo en unos minutos.'
            : mensaje || 'No se pudo registrar la postulación. Intenta de nuevo.',
        );
      }
      const resultado = await respuesta.json().catch(() => ({}));
      setSolicitud(resultado.id ? `SOL-${resultado.id}` : null);
      if (resultado.seguimiento) {
        const enlace = new URL('/mi-postulacion', window.location.origin);
        enlace.hash = new URLSearchParams({ clave: resultado.seguimiento }).toString();
        setEnlaceSeguimiento(enlace.toString());
      }
      setEnviado(true);
    } catch (error) {
      setErrorEnvio(
        error instanceof TypeError
          ? 'No se pudo conectar con el servidor. Tus datos siguen aquí; comprueba tu conexión antes de reintentar.'
          : error.message,
      );
    } finally {
      bloqueo.current = false;
      setEnviando(false);
    }
  }

  const resumenClase = clase && (
    <section
      className="postulacion-clase rounded-2xl bg-dojo-50 p-5"
      aria-label="Clase seleccionada"
    >
      <ImagenClase nombre={clase.nivel} compacta />
      <h2 className="break-words text-lg font-bold text-dojo-900">{clase.nivel}</h2>
      <p className="mt-2 text-sm text-dojo-900">{clase.sede}</p>
      {etiquetaTurno(clase) !== 'Horario' && (
        <p className="mt-2 font-semibold text-dojo-900">{etiquetaTurno(clase)}</p>
      )}
      <p className="mt-2 text-sm text-dojo-900">Prof. {clase.profesor || 'Por asignar'}</p>
      <p className="mt-2 text-sm text-dojo-900">
        {Array.isArray(clase.frecuencia) ? clase.frecuencia.join(', ') : clase.frecuencia}
      </p>
      <p className="mt-1 text-sm text-dojo-900">
        {clase.horaInicio} – {clase.horaFin}
      </p>
      {!permanente && (
        <p className="mt-2 text-sm text-dojo-900">
          Fechas de la clase: del {fechaEnEspanol(clase.fechaInicio)} al{' '}
          {fechaEnEspanol(clase.fechaFin)}
        </p>
      )}
      <div className="mt-3">
        <IndicadorCupos disponibles={clase.cuposDisponibles} total={clase.cupos} />
      </div>
    </section>
  );

  return (
    <main className="formulario-postulacion mx-auto min-h-dvh w-full max-w-xl px-4 py-6 sm:py-10">
      <header className="mb-6">
        <MarcaDojo />
        <h1 className="mt-2 text-2xl font-bold text-gray-900">
          {enviado ? 'Postulación enviada' : 'Postula a tu clase'}
        </h1>
        <p className="mt-2 text-base text-gray-600">
          {enviado
            ? 'Recibimos tus datos correctamente.'
            : 'Completa tus datos. La vacante se confirma después de la revisión del dojo.'}
        </p>
      </header>
      {enviado ? (
        <section
          ref={confirmacion}
          tabIndex={-1}
          className="postulacion-confirmacion space-y-5 rounded-2xl bg-white p-5 shadow-sm"
          aria-label="Confirmación de postulación"
        >
          {solicitud && (
            <div>
              <CopiarEnlace
                enlace={solicitud}
                etiqueta="Número de solicitud"
                mensajeCopiado="Número de solicitud copiado al portapapeles."
                solicitud
              />
              <p className="mt-2 text-sm text-gray-500">
                Guarda este número como referencia de tu postulación.
              </p>
            </div>
          )}
          {resumenClase}
          <p className="font-semibold text-gray-900">Pendiente de confirmación</p>
          <p className="text-gray-600">
            El dojo revisará tu postulación y se pondrá en contacto contigo. Este envío todavía no
            confirma una vacante.
          </p>
          {enlaceSeguimiento && (
            <a
              href={enlaceSeguimiento}
              className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-gray-900 px-4 py-3 font-semibold text-white hover:bg-gray-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-900"
            >
              Ver mi postulación <span aria-hidden="true">→</span>
            </a>
          )}
        </section>
      ) : (
        <form onSubmit={enviar} className="space-y-5" aria-busy={enviando || cargando}>
          {cargando && (
            <p role="status" className="rounded-xl bg-white p-4">
              Cargando clase…
            </p>
          )}
          {errorClase && (
            <div role="alert" className="rounded-xl bg-red-50 p-4 text-red-800">
              <p>{errorClase}</p>
              <button
                type="button"
                onClick={() => setReintento((valor) => valor + 1)}
                className="mt-3 min-h-11 rounded-lg border border-red-300 px-4 font-semibold"
              >
                Reintentar
              </button>
            </div>
          )}
          {turnos.length > 0 && !cargando && (
            <section className="rounded-2xl bg-white p-5 shadow-sm">
              <SelectorClaseTurno
                turnos={turnos}
                valor={clase?.id ?? ''}
                cambiar={(id) => setClase(turnos.find((t) => String(t.id) === String(id)) ?? null)}
                claseInicial={claseInicial}
                etiquetaClase="Clase"
                etiquetaTurno="Turno"
                className={campo}
                disabled={enviando}
              />
            </section>
          )}
          {clase?.configurado === false && (
            <p role="status" className="rounded-xl bg-amber-50 p-4 text-amber-900">
              Este turno está pendiente de asignación de sede y profesor. Elige otro turno o
              consulta al dojo.
            </p>
          )}
          {resumenClase}
          {clase && !convocatoriaAbierta && (
            <p role="alert" className="rounded-xl bg-amber-50 p-4 text-amber-900">
              {clase.fechaFin && hoy > clase.fechaFin
                ? 'Esta clase ya finalizó y no recibe postulaciones.'
                : 'Esta clase no tiene fechas válidas para recibir postulaciones. Contacta al dojo.'}
            </p>
          )}
          {convocatoriaAbierta && hoy < clase.fechaInicio && (
            <p className="rounded-xl bg-dojo-50 p-4 text-sm text-dojo-900">
              La clase empieza el {fechaEnEspanol(clase.fechaInicio)}. Ya puedes enviar tu
              postulación.
            </p>
          )}
          {sinCupos && (
            <p role="alert" className="rounded-xl bg-amber-50 p-4 text-amber-900">
              Esta clase ya no tiene cupos disponibles.
            </p>
          )}
          <fieldset
            disabled={!habilitado || enviando}
            className="min-w-0 space-y-5 rounded-2xl bg-white p-5 shadow-sm disabled:opacity-60"
          >
            <legend className="sr-only">Datos de la postulación</legend>
            <h2 className="text-lg font-bold text-gray-900">Datos del postulante</h2>
            <label className="block text-sm font-medium text-gray-800">
              Nombres y apellidos *
              <input
                className={campo}
                name="nombre"
                autoComplete="name"
                required
                minLength={3}
                maxLength={120}
                placeholder="Nombre completo"
              />
            </label>
            <label className="block text-sm font-medium text-gray-800">
              Número de WhatsApp *
              <input
                className={campo}
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                name="telefono"
                required
                pattern="[0-9]{9}"
                maxLength={9}
                title="Escribe 9 dígitos sin espacios"
                placeholder="999888111"
              />
            </label>
            <label className="block text-sm font-medium text-gray-800">
              Correo electrónico *
              <input
                className={campo}
                type="email"
                inputMode="email"
                autoComplete="email"
                name="correo"
                required
                maxLength={254}
                placeholder="correo@ejemplo.com"
              />
            </label>
            <label className="block text-sm font-medium text-gray-800">
              Fecha de nacimiento *
              <input
                className={campo}
                type="date"
                autoComplete="bday"
                name="fechaNacimiento"
                required
                max={hoy}
                min={fechaMinima.toISOString().slice(0, 10)}
                value={fechaNacimiento}
                onChange={(event) => setFechaNacimiento(event.target.value)}
              />
            </label>
            {fechaNacimiento && <p className="text-sm text-gray-600">Edad: {edad} años</p>}
            {esMenor && (
              <section
                className="space-y-5 rounded-2xl bg-white p-5 shadow-sm"
                aria-label="Datos del apoderado"
              >
                <h2 className="text-lg font-bold text-gray-900">Datos del apoderado</h2>
                <p className="text-sm text-gray-600">
                  La postulación de un menor debe ser completada y autorizada por su apoderado.
                </p>
                <label className="block text-sm font-medium text-gray-800">
                  Nombre completo del apoderado *
                  <input
                    className={campo}
                    name="nombreCompletoApoderado"
                    autoComplete="section-apoderado name"
                    required
                    minLength={3}
                    maxLength={120}
                  />
                </label>
                <label className="block text-sm font-medium text-gray-800">
                  Teléfono del apoderado *
                  <input
                    className={campo}
                    type="tel"
                    inputMode="numeric"
                    name="telefonoApoderado"
                    autoComplete="section-apoderado tel-national"
                    required
                    pattern="[0-9]{9}"
                    maxLength={9}
                    title="Escribe 9 dígitos sin espacios"
                  />
                </label>
                <label className="block text-sm font-medium text-gray-800">
                  Correo del apoderado *
                  <input
                    className={campo}
                    type="email"
                    inputMode="email"
                    name="correoApoderado"
                    autoComplete="section-apoderado email"
                    required
                    maxLength={254}
                  />
                </label>
              </section>
            )}
            <div className="flex items-start gap-2 text-xs leading-5 text-gray-600">
              <input
                id="consentimiento"
                className="mt-0.5 h-4 w-4 shrink-0 accent-dojo-700"
                type="checkbox"
                name="consentimiento"
                required
              />
              <div>
                <label htmlFor="consentimiento" className="block cursor-pointer">
                  {esMenor
                    ? 'Autorizo mis datos y los del menor.'
                    : 'Autorizo mis datos para postular.'}
                </label>
                <span className="block">
                  <button
                    type="button"
                    className="aviso-datos-enlace cursor-pointer text-dojo-700 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dojo-700"
                    onClick={(event) => {
                      event.preventDefault();
                      avisoDatos.current?.showModal();
                    }}
                  >
                    Leer aviso de privacidad
                  </button>
                </span>
              </div>
            </div>
          </fieldset>
          {errorEnvio && (
            <div
              ref={aviso}
              tabIndex={-1}
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-800"
            >
              {errorEnvio}
            </div>
          )}
          <button
            type="submit"
            disabled={!habilitado || enviando}
            className="min-h-12 w-full rounded-xl bg-dojo-700 px-4 py-3 text-base font-semibold text-white shadow-sm transition hover:bg-dojo-800 disabled:cursor-not-allowed disabled:bg-gray-400"
          >
            {enviando ? 'Enviando…' : 'Enviar postulación'}
          </button>
        </form>
      )}
      <dialog
        ref={avisoDatos}
        aria-labelledby="titulo-aviso-datos"
        className="m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-2xl border-0 bg-white p-5 text-sm leading-6 text-gray-700 shadow-xl backdrop:bg-black/40"
      >
        <h2 id="titulo-aviso-datos" className="text-lg font-bold text-gray-900">
          Uso de tus datos
        </h2>
        <p className="mt-3">
          El dojo utilizará los datos del postulante y, cuando corresponda, de su apoderado para
          evaluar esta postulación, gestionar los cupos y comunicar su resultado. Se almacenan en
          una hoja de Google Sheets administrada por el dojo. Puedes solicitar al administrador del
          dojo información, corrección o eliminación de tus datos.
        </p>
        <p className="mt-3">
          Esta autorización se limita a la gestión de tu postulación; no incluye publicidad.
          {esMenor &&
            ' Si el postulante es menor de edad, la autorización corresponde a su apoderado.'}
        </p>
        <button
          type="button"
          className="mt-4 min-h-11 w-full cursor-pointer rounded-xl bg-dojo-700 px-4 py-2 font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dojo-700"
          onClick={() => avisoDatos.current?.close()}
        >
          Cerrar
        </button>
      </dialog>
    </main>
  );
}

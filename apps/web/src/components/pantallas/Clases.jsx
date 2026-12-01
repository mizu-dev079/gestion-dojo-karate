import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../../lib/api.js';
import { actualizarNavegacion } from '../../lib/navegacion.js';
import { agruparClases } from '../../lib/turnos.js';
import PortadaClase from '../PortadaClase.jsx';
import IconoPerfil from '../perfiles/IconoPerfil.jsx';
import TarjetaClase from '../TarjetaClase.jsx';

export default function Clases() {
  const [clases, setClases] = useState([]);
  const [grupoSeleccionado, setGrupoSeleccionado] = useState(null);
  useEffect(() => {
    const leer = () => {
      const valor = new URLSearchParams(window.location.search).get('clase');
      setGrupoSeleccionado(valor ? Number(valor) : null);
    };
    leer();
    window.addEventListener('popstate', leer);
    return () => window.removeEventListener('popstate', leer);
  }, []);
  function elegirGrupo(id) {
    setGrupoSeleccionado(id);
    const url = new URL(window.location.href);
    if (id) url.searchParams.set('clase', id);
    else url.searchParams.delete('clase');
    actualizarNavegacion(url, false);
  }
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState('');
  const diasSemana = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

  const ordenarDias = (dias) => {
    return diasSemana.filter((dia) => dias.includes(dia));
  };

  const cargarClases = useCallback(async () => {
    setCargando(true);
    setErrorCarga('');
    try {
      const respuesta = await apiFetch('/clases/catalogo', { cache: 'no-store' });

      if (!respuesta.ok) {
        throw new Error('No se pudieron cargar las clases');
      }

      const datos = await respuesta.json();

      setClases(datos.clases.flatMap((c) => c.turnos));
    } catch (error) {
      console.error('Error al cargar clases:', error);

      setErrorCarga('No se pudieron cargar las clases. Comprueba tu conexión e intenta de nuevo.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarClases();
    const actualizarAlVolver = (event) => {
      if (event.persisted) cargarClases();
    };
    window.addEventListener('pageshow', actualizarAlVolver);
    return () => window.removeEventListener('pageshow', actualizarAlVolver);
  }, [cargarClases]);

  const grupos = agruparClases(clases);
  const grupoActual = grupos.find((g) => g.id === grupoSeleccionado);
  const turnosVisibles = grupoActual?.turnos ?? [];
  return (
    <div className="min-h-0 bg-[var(--page-background)] text-gray-800">
      <main className="space-y-4 px-4 pb-10 pt-4" aria-busy={cargando}>
        {cargando ? (
          <p role="status" className="rounded-2xl bg-white p-5 text-sm text-gray-600">
            Cargando clases…
          </p>
        ) : errorCarga ? (
          <div
            role="alert"
            className="rounded-2xl border border-red-100 bg-red-50 p-5 text-sm text-red-800"
          >
            <p>{errorCarga}</p>
            <button
              type="button"
              onClick={cargarClases}
              className="mt-3 rounded-xl border border-red-200 px-4 font-semibold"
            >
              Reintentar
            </button>
          </div>
        ) : clases.length === 0 ? (
          <section className="rounded-2xl border border-dashed border-gray-300 bg-white p-6 text-center">
            <h2 className="text-base font-semibold text-gray-800">
              Todavía no hay clases registradas
            </h2>
            <p className="mt-2 text-sm text-gray-500">
              Los horarios oficiales del dojo se registran en Google Sheets.
            </p>
          </section>
        ) : (
          <div
            className={
              grupoActual
                ? 'clases-turnos space-y-3'
                : 'clases-catalogo grid gap-4 sm:grid-cols-2 xl:grid-cols-3'
            }
          >
            {grupoActual ? (
              <>
                <button
                  type="button"
                  className="min-h-11 font-semibold text-dojo-700"
                  onClick={() => elegirGrupo(null)}
                >
                  ← Volver a las clases
                </button>
                <h2 className="turnos-titulo text-lg font-bold">
                  <IconoPerfil nombre="clase" size={24} />
                  {grupoActual.nombre}
                </h2>
                {turnosVisibles.map((clase) => (
                  <TarjetaClase
                    key={clase.id}
                    clase={clase}
                    dias={
                      Array.isArray(clase.frecuencia)
                        ? ordenarDias(clase.frecuencia).join(', ')
                        : clase.frecuencia
                    }
                  />
                ))}{' '}
              </>
            ) : (
              grupos.map((g) => (
                <section
                  key={g.id}
                  className="curso-tarjeta flex h-full flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm"
                >
                  <PortadaClase nombre={g.nombre} turnos={g.turnos.length} />
                  <div className="flex flex-1 flex-col gap-3 p-4">
                    <button
                      type="button"
                      aria-label={`Ver turnos de ${g.nombre}`}
                      className="curso-tarjeta__accion mt-auto min-h-11 rounded-xl bg-dojo-600 px-4 py-2 font-semibold text-white transition-colors hover:bg-dojo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dojo-600"
                      onClick={() => elegirGrupo(g.id)}
                    >
                      Ver turnos <IconoPerfil nombre="flecha" size={18} />
                    </button>
                  </div>
                </section>
              ))
            )}
          </div>
        )}
      </main>
    </div>
  );
}

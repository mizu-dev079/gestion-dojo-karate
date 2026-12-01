import { useId, useState } from 'react';
import { fechaVisible } from '../../../lib/fechas.js';
import { limiteRecuperaciones as base } from '../../../lib/seguimiento.js';
import FormularioAccion from '../../FormularioAccion.jsx';
import ResumenPersona from '../../ResumenPersona.jsx';
import IconoPerfil from '../IconoPerfil.jsx';

export default function FichaAlumnoProfesor({
  alumno,
  seleccion,
  setSeleccion,
  ocupado,
  guardar,
  soloSolicitudes = false,
}) {
  const [expandido, setExpandido] = useState(false);
  const s = alumno.seguimiento;
  const pausa = s.congelamientos.at(-1);
  const abrir = (accion, datos = {}) => setSeleccion({ alumnoId: alumno.id, accion, ...datos });

  const contenidoId = useId();

  const solicitudesPendientes = s.solicitudes.filter((r) => r.estado === 'pendiente');
  const tieneAccionActiva = seleccion?.alumnoId === alumno.id;

  // Estado sintético para la sublínea discreta
  const estadoTexto = s.congelado
    ? 'Congelado'
    : !s.plan
      ? 'Sin plan'
      : solicitudesPendientes.length > 0
        ? 'Solicitud pendiente'
        : 'Activo';

  return (
    <article className="persona-ficha">
      <ResumenPersona
        nombre={alumno.nombre}
        estado={estadoTexto}
        saldo={s.plan ? s.pendientes : undefined}
        onClick={() => setExpandido(!expandido)}
        expandido={expandido || tieneAccionActiva}
        controles={expandido || tieneAccionActiva ? contenidoId : undefined}
      />
      {/* Contenido secundario (desplegable) */}
      {(expandido || tieneAccionActiva) && (
        <div id={contenidoId} className="persona-ficha__contenido space-y-3">
          {/* Datos del plan */}
          {!soloSolicitudes &&
            (s.plan ? (
              <p className="text-gray-600">
                <strong className="text-gray-800">Plan:</strong> {s.plan.dias.join(', ')} ·{' '}
                {s.plan.cantidad} clases por paquete
              </p>
            ) : (
              <p className="text-red-700">El alumno no tiene un plan activo asignado.</p>
            ))}

          {/* Información si el plan está congelado */}
          {!soloSolicitudes && s.congelado && pausa && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-amber-900 space-y-1.5">
              <p>
                <strong>Plan en pausa:</strong>{' '}
                {pausa.hasta
                  ? `Regresa el ${fechaVisible(pausa.hasta)}`
                  : 'Sin fecha de regreso establecida.'}{' '}
                · Motivo: {pausa.motivo}
              </p>
              <button
                type="button"
                disabled={ocupado}
                onClick={() => guardar(alumno.id, { accion: 'reactivar', version: s.version })}
                className="ficha-accion ficha-accion--principal"
              >
                Reactivar plan
              </button>
            </div>
          )}

          {/* Solicitudes de congelamiento del alumno */}
          {solicitudesPendientes.map((r) => (
            <div key={r.id} className="space-y-2 rounded-lg bg-gray-50 p-3 text-gray-700">
              <div className="flex flex-wrap items-start justify-between gap-1">
                <strong className="text-sm text-gray-900">Congelamiento solicitado</strong>
                <span className="text-xs text-gray-500">{fechaVisible(r.fecha)}</span>
              </div>
              <p>
                Motivo: {r.motivo}
                {r.hasta ? ` · Regreso estimado: ${fechaVisible(r.hasta)}` : ''}
              </p>
              {r.respuesta && <p className="text-gray-600">Respuesta: {r.respuesta}</p>}

              {!(
                tieneAccionActiva &&
                seleccion.accion === 'resolverSolicitud' &&
                seleccion.id === r.id
              ) && (
                <button
                  type="button"
                  disabled={ocupado}
                  onClick={() => abrir('resolverSolicitud', { id: r.id })}
                  className="ficha-accion ficha-accion--principal"
                >
                  <IconoPerfil nombre="postulaciones" size={15} />
                  Revisar solicitud
                </button>
              )}
            </div>
          ))}

          {/* Formulario de acción contextual */}
          {tieneAccionActiva && (
            <FormularioAccion
              key={`${alumno.id}-${seleccion.accion}-${seleccion.id ?? ''}`}
              alumno={alumno}
              seleccion={seleccion}
              ocupado={ocupado}
              guardar={guardar}
              cerrar={() => setSeleccion(null)}
            />
          )}

          {/* Las acciones se concentran en el formulario mientras está abierto. */}
          {!soloSolicitudes && s.plan && !tieneAccionActiva && (
            <div className="pt-1 flex flex-wrap gap-2">
              {!s.congelado && solicitudesPendientes.length === 0 && (
                <button
                  type="button"
                  disabled={ocupado}
                  onClick={() => abrir('congelar')}
                  className="ficha-accion"
                >
                  <IconoPerfil nombre="pausa" size={15} />
                  Congelar
                </button>
              )}
              <button
                type="button"
                disabled={ocupado}
                onClick={() => abrir('recuperar')}
                className="ficha-accion"
              >
                <IconoPerfil nombre="historial" size={15} />
                Autorizar recuperación
              </button>
            </div>
          )}

          {/* Historial colapsable */}
          {!soloSolicitudes && s.plan && (
            <details className="pt-2 border-t border-gray-200/80">
              <summary className="cursor-pointer font-semibold text-gray-600 hover:text-gray-900">
                Historial del alumno
              </summary>
              <div className="mt-2 space-y-2.5 pt-1 text-gray-600">
                {s.solicitudes.some((r) => r.estado !== 'pendiente') && (
                  <div>
                    <strong>Solicitudes anteriores</strong>
                    {s.solicitudes
                      .filter((r) => r.estado !== 'pendiente')
                      .map((r) => (
                        <p key={r.id}>
                          {fechaVisible(r.fecha)} · {r.estado} · {r.motivo}
                          {r.respuesta && ` · ${r.respuesta}`}
                        </p>
                      ))}
                  </div>
                )}
                <div>
                  <strong className="block text-gray-800">Paquetes de clases</strong>
                  {!s.pagos.length ? (
                    <p className="text-gray-400">Sin paquetes registrados.</p>
                  ) : (
                    <ul className="mt-1 space-y-1">
                      {s.pagos.map((p) => (
                        <li key={p.id} className="rounded bg-white p-1.5 border border-gray-100">
                          {fechaVisible(p.fecha)} · {p.restantes} de {p.cantidad} clases pendientes
                          · Recuperaciones:{' '}
                          {s.recuperaciones.filter((r) => r.pagoId === p.id && !r.revocada).length}{' '}
                          de {base(p)} autorizadas
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div>
                  <strong className="block text-gray-800">Recuperaciones</strong>
                  {!s.recuperaciones.length ? (
                    <p className="text-gray-400">Sin autorizaciones registradas.</p>
                  ) : (
                    <ul className="mt-1 space-y-1">
                      {s.recuperaciones.map((r) => (
                        <li
                          key={r.id}
                          className="flex items-center justify-between gap-2 bg-white p-1.5 rounded border border-gray-100"
                        >
                          <span>
                            {fechaVisible(r.fecha)} · {r.revocada ? 'Revocada' : 'Autorizada'} ·{' '}
                            {r.motivo}
                          </span>
                          {!r.revocada && (
                            <button
                              type="button"
                              disabled={ocupado}
                              onClick={() => abrir('revocarRecuperacion', { id: r.id })}
                              className="font-semibold text-dojo-700 hover:underline"
                            >
                              Revocar
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div>
                  <strong className="block text-gray-800">Asistencias recientes</strong>
                  {!s.asistencias.length ? (
                    <p className="text-gray-400">Sin asistencias registradas.</p>
                  ) : (
                    <ul className="mt-1 space-y-1 max-h-32 overflow-y-auto">
                      {s.asistencias.slice(-10).map((a) => (
                        <li key={a.fecha} className="bg-white p-1 rounded border border-gray-100">
                          {fechaVisible(a.fecha)} ·{' '}
                          {a.estado === 'presente'
                            ? 'Presente'
                            : a.estado === 'avisada'
                              ? 'Ausencia avisada'
                              : 'Falta'}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </details>
          )}
        </div>
      )}
    </article>
  );
}

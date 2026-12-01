import { diasCortos, etiquetaTurno } from '../lib/clases.js';
import IndicadorCupos from './IndicadorCupos.jsx';
import IconoPerfil from './perfiles/IconoPerfil.jsx';

export default function TarjetaClase({ clase, dias, onEditar, ocupado = false }) {
  const tituloId = `clase-${clase.id}`;
  const turno = etiquetaTurno(clase);
  const diasCompletos = dias || 'Días por confirmar';
  const frecuencia = dias
    ? dias
        .split(',')
        .map((dia) => diasCortos[dia.trim()] ?? dia.trim())
        .join(' · ')
    : diasCompletos;
  return (
    <article aria-labelledby={tituloId} className="turno-tarjeta">
      <div className="turno-tarjeta__cabecera">
        <h2 id={tituloId}>{turno}</h2>
        <button
          type="button"
          disabled={ocupado}
          onClick={() => onEditar(clase)}
          className="turno-tarjeta__editar"
          aria-label={`Editar ${turno.toLowerCase()} de ${clase.claseNombre ?? clase.nivel}`}
          title="Editar turno"
        >
          <IconoPerfil nombre="editar" size={18} />
        </button>
      </div>
      {clase.configurado === false && (
        <p className="turno-tarjeta__aviso">
          Completa la sede y el profesor para habilitar inscripciones.
        </p>
      )}
      <div className="turno-tarjeta__horario">
        <p className="turno-tarjeta__dato" title={diasCompletos}>
          <IconoPerfil nombre="calendario" size={18} />
          <span aria-hidden="true">{frecuencia}</span>
          <span className="sr-only">{diasCompletos}</span>
        </p>
        <p className="turno-tarjeta__dato">
          <IconoPerfil nombre="reloj" size={18} />
          <span>
            {clase.horaInicio && clase.horaFin
              ? `${clase.horaInicio}–${clase.horaFin}`
              : 'Horario por confirmar'}
          </span>
        </p>
      </div>
      <div className="turno-tarjeta__cupos">
        <IconoPerfil nombre="alumnos" size={18} />
        <IndicadorCupos disponibles={clase.cuposDisponibles} compacto />
      </div>
      <div className="turno-acciones">
        <a
          href={`/postulaciones?clase=${encodeURIComponent(clase.id)}`}
          data-astro-prefetch="hover"
          className="turno-tarjeta__principal inline-flex min-h-11 items-center justify-center"
          aria-label={`Ver postulaciones de ${clase.claseNombre ?? clase.nivel}, ${turno.toLowerCase()}`}
        >
          <IconoPerfil nombre="postulaciones" size={18} />
          Postulaciones
        </a>
        <a
          href={`/compartir-convocatoria?clase=${encodeURIComponent(clase.claseBaseId ?? clase.id)}${clase.turnoId !== undefined ? `&turno=${clase.id}` : ''}`}
          data-astro-prefetch="hover"
          className="turno-tarjeta__compartir inline-flex min-h-11 items-center justify-center"
          aria-label={`Compartir ${clase.claseNombre ?? clase.nivel}, ${turno.toLowerCase()}`}
        >
          <IconoPerfil nombre="compartir" size={18} />
          Compartir
        </a>
      </div>
    </article>
  );
}

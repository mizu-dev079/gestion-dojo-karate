import { useSesion } from '../hooks/useSesion.js';
import { seccionesAdministracion as enlaces } from '../lib/secciones.js';
import IconoPerfil from './perfiles/IconoPerfil.jsx';

export default function CabeceraAdministracion({ active }) {
  const sesion = useSesion();
  if (sesion?.perfil !== 'administrador') return null;
  return (
    <div className="admin-cabecera perfil-page">
      <nav className="perfil-accesos admin-accesos" aria-label="Navegación principal">
        {enlaces.map((enlace) => (
          <a
            key={enlace.id}
            className="admin-link"
            href={enlace.href}
            data-astro-prefetch="hover"
            aria-current={active === enlace.id ? 'page' : undefined}
          >
            <IconoPerfil nombre={enlace.icono} />
            <span className="admin-link__texto">{enlace.nombre}</span>
          </a>
        ))}
      </nav>
    </div>
  );
}

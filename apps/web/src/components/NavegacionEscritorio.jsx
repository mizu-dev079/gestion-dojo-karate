import { useEffect, useState } from 'react';
import { useSesion } from '../hooks/useSesion.js';
import { enlaceCuentaAdmin, origenCuentaAdmin } from '../lib/navegacionAdmin.js';
import { enlaceAyuda, enlaceCuenta, origenCuenta } from '../lib/navegacionPerfil.js';
import { seccionesDelPerfil } from '../lib/secciones.js';
import MarcaDojo from './MarcaDojo.jsx';
import IconoPerfil from './perfiles/IconoPerfil.jsx';

export default function NavegacionEscritorio() {
  const sesion = useSesion();
  const [ubicacion, setUbicacion] = useState({ ruta: '', busqueda: '' });
  useEffect(() => {
    const actualizar = () =>
      setUbicacion({
        ruta: window.location.pathname.replace(/\/$/, ''),
        busqueda: window.location.search,
      });
    actualizar();
    window.addEventListener('popstate', actualizar);
    window.addEventListener('dojo:navegacion', actualizar);
    return () => {
      window.removeEventListener('popstate', actualizar);
      window.removeEventListener('dojo:navegacion', actualizar);
    };
  }, []);
  if (!sesion) return null;
  const admin = sesion.perfil === 'administrador';
  const { ruta, busqueda } = ubicacion;
  const origen = ['/usuario', '/ajustes'].includes(ruta)
    ? admin
      ? origenCuentaAdmin(busqueda)
      : origenCuenta(busqueda)
    : ruta + busqueda;
  const cuenta = admin ? enlaceCuentaAdmin(origen) : enlaceCuenta(origen);
  const ayuda = admin
    ? `/ajustes?volver=${encodeURIComponent(origen)}`
    : enlaceAyuda(new URLSearchParams({ volver: origen }).toString());
  const activa = (href) =>
    ruta === href ||
    (href === '/clases' &&
      ['/compartir-convocatoria', '/configurar-convocatoria', '/nueva-clase'].includes(ruta)) ||
    (href === '/cuentas' && (ruta.startsWith('/cuentas/') || ruta === '/profesores'));
  return (
    <div className="escritorio-menu">
      <a
        className="escritorio-menu__marca"
        href={admin ? '/clases' : '/alumnos'}
        data-astro-prefetch="hover"
        aria-label="Shinken Dojo — Inicio"
      >
        <MarcaDojo compacta />
      </a>
      <p className="escritorio-menu__perfil">
        {admin
          ? 'Administración'
          : sesion.perfil === 'profesor'
            ? 'Área del profesor'
            : 'Área del alumno'}
      </p>
      <nav className="escritorio-menu__enlaces" aria-label="Navegación del portal">
        {seccionesDelPerfil(sesion.perfil).map((enlace) => (
          <a
            key={enlace.id}
            href={enlace.href}
            data-astro-prefetch="hover"
            aria-current={activa(enlace.href) ? 'page' : undefined}
          >
            <IconoPerfil nombre={enlace.icono} size={20} />
            <span>{enlace.nombre}</span>
          </a>
        ))}
      </nav>
      <nav className="escritorio-menu__enlaces escritorio-menu__pie" aria-label="Cuenta y ayuda">
        <a
          href={cuenta}
          data-astro-prefetch="hover"
          aria-current={ruta === '/usuario' ? 'page' : undefined}
        >
          <IconoPerfil nombre="cuenta" size={20} /> Mi cuenta
        </a>
        <a
          href={ayuda}
          data-astro-prefetch="hover"
          aria-current={ruta === '/ajustes' ? 'page' : undefined}
        >
          <IconoPerfil nombre="ayuda" size={20} /> Ayuda
        </a>
      </nav>
    </div>
  );
}

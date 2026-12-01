export const seccionesAdministracion = [
  { id: 'inicio', href: '/clases', nombre: 'Clases', icono: 'clase' },
  { id: 'postulaciones', href: '/postulaciones', nombre: 'Postulaciones', icono: 'postulaciones' },
  { id: 'calendario', href: '/calendario', nombre: 'Asistencia', icono: 'calendario' },
  { id: 'alumnos', href: '/alumnos', nombre: 'Alumnos', icono: 'alumnos' },
];

export function seccionesDelPerfil(perfil) {
  return perfil === 'administrador'
    ? [
        ...seccionesAdministracion,
        { id: 'cuentas', href: '/cuentas', nombre: 'Cuentas', icono: 'seguridad' },
      ]
    : [
        { id: 'alumnos', href: '/alumnos', nombre: 'Mis clases', icono: 'clase' },
        { id: 'calendario', href: '/calendario', nombre: 'Asistencia', icono: 'calendario' },
      ];
}

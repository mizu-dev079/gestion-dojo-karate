const trazos = {
  ojo: ['M2 12s3-7 10-7 10 7 10 7-3 7-10 7S2 12 2 12Z', 'M15 12a3 3 0 1 0-6 0 3 3 0 0 0 6 0'],
  ojoOculto: [
    'M3 3l18 18',
    'M10.6 5.1 12 5c7 0 10 7 10 7a18 18 0 0 1-3 4',
    'M6.2 6.2A19 19 0 0 0 2 12s3 7 10 7a12 12 0 0 0 5.8-1.8',
    'M10 10a3 3 0 0 0 4 4',
  ],
  reloj: ['M21 12a9 9 0 1 0-18 0 9 9 0 0 0 18 0', 'M12 7v5l3 2'],
  compartir: [
    'M18 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
    'M6 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
    'M18 15a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
    'm8.6 10.5 6.8-3M8.6 13.5l6.8 3',
  ],
  buscar: ['M21 21l-5-5', 'M18 10a8 8 0 1 0-16 0 8 8 0 0 0 16 0'],
  filtros: ['M4 7h16M4 17h16', 'M8 4v6M16 14v6'],
  actualizar: ['M20 7v5h-5', 'M4 17v-5h5', 'M6 7a7 7 0 0 1 12-1l2 3M4 15l2 3a7 7 0 0 0 12-1'],
  postulaciones: ['M8 4H5v17h14V4h-3', 'M9 3h6v4H9z', 'm8 13 2 2 5-5', 'M8 18h8'],
  cuenta: ['M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8', 'M4 21v-2a8 8 0 0 1 16 0v2'],
  seguridad: ['M5 10h14v11H5z', 'M8 10V7a4 4 0 0 1 8 0v3', 'M12 14v3'],
  ayuda: [
    'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18',
    'M9.5 8.5a2.5 2.5 0 1 1 4 2c-1 .7-1.5 1-1.5 2.5',
    'M12 17h.01',
  ],
  calendario: ['M5 5h14v15H5z', 'M8 3v4M16 3v4M5 10h14', 'm9 15 2 2 4-4'],
  alumnos: [
    'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2',
    'M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8',
    'M17 4a4 4 0 0 1 0 8M22 21v-2a4 4 0 0 0-3-3.87',
  ],
  clase: ['m3 9 9-5 9 5-9 5-9-5Z', 'M6 11v6l6 3 6-3v-6'],
  pausa: ['M8 5v14M16 5v14'],
  historial: ['M3 11a9 9 0 1 1 2.5 7', 'M3 4v7h7', 'M12 7v5l3 2'],
  flecha: ['M5 12h14', 'm13 6 6 6-6 6'],
  presente: ['m5 12 4 4L19 6'],
  falta: ['M6 6l12 12M18 6 6 18'],
  copiar: ['M9 9h12v12H9z', 'M5 15H3V3h12v2'],
};
export default function IconoPerfil({ nombre, size = 22 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {(trazos[nombre] ?? trazos.clase).map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

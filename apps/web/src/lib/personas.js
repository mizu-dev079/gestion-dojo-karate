const ordenEspanol = new Intl.Collator('es', { sensitivity: 'base', numeric: true });

/** Ordena una copia para no modificar el estado ni el orden de los datos recibidos. */
export function ordenarPorNombre(personas) {
  return [...personas].sort((a, b) =>
    ordenEspanol.compare((a.nombre ?? '').trim(), (b.nombre ?? '').trim()),
  );
}

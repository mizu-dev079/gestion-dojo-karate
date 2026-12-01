import { google, type sheets_v4 } from 'googleapis';
import { env } from '../config/env.js';

let clienteCompartido: Promise<sheets_v4.Sheets> | null = null;

/** Reutiliza la autenticación; GoogleAuth renueva su token sin almacenar respuestas de Sheets. */
export function crearClienteSheets(): Promise<sheets_v4.Sheets> {
  if (!clienteCompartido) {
    const inicio = iniciarCliente();
    clienteCompartido = inicio;
    inicio.catch(() => {
      if (clienteCompartido === inicio) clienteCompartido = null;
    });
  }
  return clienteCompartido;
}

async function iniciarCliente() {
  const auth = new google.auth.GoogleAuth({
    ...(env.GOOGLE_CREDENTIALS_JSON
      ? { credentials: JSON.parse(env.GOOGLE_CREDENTIALS_JSON) }
      : { keyFile: env.GOOGLE_CREDENTIALS_PATH }),
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });

  await auth.getClient();

  return google.sheets({
    version: 'v4',
    auth,
  });
}

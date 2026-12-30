// Todo lo que cambia de una página a otra está en este archivo.

// Planilla donde se guarda la lista
export const SPREADSHEET_ID = "15_lqyiG2uB0GSp5RWFc5x0f06YilMQaCBXm3EDMFAq8";
export const SHEET_NAME = "Items"; // pestaña/hoja

// Login con Google
export const OAUTH_CLIENT_ID = "125380828558-eitpoc7fjjrqa1rseaghpkf0sdfn8mve.apps.googleusercontent.com";
export const SCOPE_PLANILLA = "https://www.googleapis.com/auth/spreadsheets"; // leer y escribir
export const OAUTH_SCOPES = `openid email ${SCOPE_PLANILLA}`;

// Prefijo de lo que se guarda en el navegador. Todas las páginas de un mismo github.io
// comparten ese espacio, así que cada una necesita un prefijo distinto.
export const PREFIJO = "lista";

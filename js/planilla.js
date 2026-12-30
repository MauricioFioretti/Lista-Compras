// Lectura y escritura de la lista en Google Sheets.
// Columnas: A texto | B completado (true = para comprar) | C seccion | D subseccion | E no_disponible
// Z1: cuándo fue el último cambio, en milisegundos.

import { SHEET_NAME } from "./config.js";
import { agregarFilas, escribirRangos, leerRangos } from "./sheets.js";

export const SECCION_COMUN = "Super"; // la de los items que no tienen ninguna

const FILA_VACIA = ["", "", "", "", ""];
const esSi = (celda = "") => /^(true|verdadero|1)$/i.test(celda.trim());

// Devuelve { filas: [{ fila: número, item }], marca: lo que dice Z1 }
export async function leerLista(token) {
  const [celdas, meta] = await leerRangos(token, [`${SHEET_NAME}!A2:E`, `${SHEET_NAME}!Z1`]);
  const filas = celdas.map(([texto = "", completado, seccion = "", subseccion = "", noDisponible], i) => ({
    fila: i + 2,
    item: {
      texto: texto.trim(),
      completado: esSi(completado),
      seccion: seccion.trim() || SECCION_COMUN,
      subseccion: subseccion.trim(),
      noDisponible: esSi(noDisponible),
    },
  }));
  return { filas: filas.filter(({ item }) => item.texto), marca: Number(meta[0]?.[0]) || 0 };
}

const aCeldas = ({ texto, completado, seccion, subseccion, noDisponible }) =>
  [texto, completado, seccion, subseccion, noDisponible];

// plan: lo que devuelve planear() en cambios.js
export async function escribirPlan(token, { editar, vaciar, agregar }, marca) {
  // Una pestaña que quedó abierta con la versión anterior mira Z1 para saber si hubo cambios:
  // tiene que ser siempre un número nuevo, aunque el reloj de este dispositivo atrase
  const rangos = { [`${SHEET_NAME}!Z1`]: [[Math.max(Date.now(), marca + 1)]] };

  for (const { fila, item, campos } of editar) {
    // Los tildes que no se tocaron van sin valor: Google deja esas celdas como están. El texto y
    // la sección van siempre, por si otra persona acaba de borrar la fila.
    const celdas = aCeldas({ ...item, completado: undefined, noDisponible: undefined, ...campos });
    rangos[`${SHEET_NAME}!A${fila}:E${fila}`] = [celdas];
  }
  // La fila se vacía y no se elimina: eliminarla correría las de abajo justo cuando otro
  // dispositivo puede estar por escribir en ellas
  for (const fila of vaciar) rangos[`${SHEET_NAME}!A${fila}:E${fila}`] = [FILA_VACIA];

  await escribirRangos(token, rangos);
  if (agregar.length) await agregarFilas(token, `${SHEET_NAME}!A:E`, agregar.map(aCeldas));
}

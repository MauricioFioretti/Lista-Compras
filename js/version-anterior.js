// La versión anterior de la página guardaba otras cosas en el navegador. Acá se rescata lo que sirve
// y se borra el resto. Se puede eliminar a mediados de 2027, junto con lo que lo usa en lista.js y
// scripts.js: para entonces todos los dispositivos ya habrán pasado por acá.

import { borrar, guardar, leer, leerJSON } from "./almacen.js";

const COPIA = "lista_drive_cache_v3";        // { items }: la última lista que se vio
const PENDIENTES = "lista_drive_pending_v3"; // { items }: la lista entera, si algo quedó sin enviar
const EMAIL = "lista_oauth_email_v2";

// Al abrir la página: la cuenta, para no tener que elegirla de nuevo, y la copia
if (leer(EMAIL) && !leer("lista_oauth_email_v1")) guardar("lista_oauth_email_v1", leer(EMAIL));
if (leerJSON(COPIA)?.items && !leer("lista_cache_v1")) guardar("lista_cache_v1", leerJSON(COPIA).items);
for (const clave of [COPIA, EMAIL, "lista_oauth_token_v2", "lista_tombstones_v1"]) borrar(clave);

// Lo que quedó sin enviar es la lista entera y no dice qué se había cambiado. Lo único seguro es
// agregar los items que en la planilla no están: de eso se encarga lista.js después de leerla.
export function tomarPendientes() {
  const items = leerJSON(PENDIENTES)?.items ?? [];
  borrar(PENDIENTES);
  return items;
}

import "./version-anterior.js"; // va primero: acomoda lo guardado antes de que lo lean los demás
import { claveDe } from "./cambios.js";
import { actualizar, iniciarConexion, yaSeLeyo } from "./conexion.js";
import {
  agregarItem, alCambiarOtraPestana, borrarItem, buscarItem, editarItem, olvidar, pendientes, sincronizar,
  verLista,
} from "./lista.js";
import { renovarToken, tokenVigente } from "./oauth.js";
import {
  acomodar, comparar, mostrarCartel, separarItems, sinAcentos, sinSaltos, sinSaltosPorAvisos,
} from "./pantalla.js";
import { SECCION_COMUN } from "./planilla.js";

const $ = (id) => document.getElementById(id);
const lista = $("lista");
const form = $("form-agregar");
const buscador = $("buscador");

const SECCIONES = ["Verdulería", "Super", "Otros"]; // van en este orden; las demás, después
const SIN_SUBSECCION = "Sin subsección";
const ZONAS = [
  { zona: $("zona-comprar"), es: (item) => item.completado && !item.noDisponible },
  { zona: $("zona-no-disponible"), es: (item) => item.noDisponible },
  { zona: $("zona-resto"), es: (item) => !item.completado && !item.noDisponible },
];

// ================== LA LISTA EN PANTALLA ==================
// Los recuadros, títulos y filas ya armados se usan de nuevo en el próximo dibujo
const armados = new Map();
function armar(clave, crear) {
  if (!armados.has(clave)) armados.set(clave, crear());
  return armados.get(clave);
}

const copiarMolde = (id) => $(id).content.firstElementChild.cloneNode(true);
const lugarDe = (seccion) => {
  const lugar = SECCIONES.findIndex((nombre) => sinAcentos(nombre) === seccion);
  return lugar < 0 ? SECCIONES.length : lugar;
};

// Los items en el orden en que se ven, con su sección y subsección sin diferencias de escritura
function ordenarItems() {
  return verLista()
    .map((item) => {
      const seccion = sinAcentos(item.seccion);
      return { item, seccion, lugar: lugarDe(seccion), sub: sinAcentos(item.subseccion || SIN_SUBSECCION) };
    })
    .sort((a, b) => a.lugar - b.lugar || comparar(a.seccion, b.seccion) || comparar(a.sub, b.sub)
      || comparar(a.item.texto, b.item.texto));
}

function crearSeccion(nombre, seccion) {
  const recuadro = copiarMolde("plantilla-seccion");
  recuadro.classList.add(`sec-${lugarDe(seccion) < SECCIONES.length ? seccion : "default"}`);
  recuadro.firstElementChild.textContent = nombre;
  return recuadro;
}

function crearSubseccion(nombre) {
  const titulo = document.createElement("h4");
  titulo.textContent = nombre;
  return titulo;
}

function filaDe(item) {
  const fila = armar(claveDe(item.texto), () => copiarMolde("plantilla-item"));
  if (fila.item === item) return fila;
  fila.item = item;
  const noHay = fila.querySelector(".btn-nohay");
  fila.querySelector("span").textContent = item.texto;
  fila.querySelector("input").checked = item.completado;
  noHay.textContent = item.noDisponible ? "Volver" : "No hay";
  noHay.title = item.noDisponible ? "Sacar de No disponible" : "Marcar como No disponible";
  noHay.hidden = !item.completado && !item.noDisponible;
  return fila;
}

function dibujar() {
  const palabras = sinAcentos(buscador.value).split(/\s+/).filter(Boolean);
  const coincide = (texto) => palabras.every((palabra) => texto.includes(palabra));
  const items = ordenarItems().filter(({ item }) => !palabras.length || coincide(sinAcentos(item.texto)));
  const foco = document.activeElement;

  for (const { zona, es } of ZONAS) {
    const recuadros = new Map(); // el recuadro de cada sección → lo que va adentro
    for (const { item, seccion, sub } of items.filter((x) => es(x.item))) {
      const clave = `${zona.id}\n${seccion}`;
      const recuadro = armar(clave, () => crearSeccion(item.seccion, seccion));
      const titulo = armar(`${clave}\n${sub}`, () => crearSubseccion(item.subseccion || SIN_SUBSECCION));
      if (!recuadros.has(recuadro)) recuadros.set(recuadro, new Set([recuadro.firstElementChild]));
      recuadros.get(recuadro).add(titulo).add(filaDe(item));
    }
    acomodar(zona, [zona.firstElementChild, ...recuadros.keys()]);
    for (const [recuadro, contenido] of recuadros) acomodar(recuadro, [...contenido]);
    zona.hidden = !recuadros.size;
  }

  $("vacio").hidden = items.length > 0;
  $("vacio").textContent =
    palabras.length ? `No hay items con «${buscador.value.trim()}».`
    : yaSeLeyo() ? "Todavía no hay items."
    : "Conectate con Google para ver la lista.";

  // Quien usa el teclado sigue parado en el item que tildó, aunque haya cambiado de lugar
  if (foco !== document.activeElement) foco.focus({ preventScroll: true });
}

const redibujar = () => sinSaltos(lista.querySelectorAll("h2, h3, h4, .item-container"), dibujar);

// ================== CAMBIAR LA LISTA ==================
let espera;
let sePuedeRenovar = true;

// Después de cada cambio: se ve enseguida y se envía medio segundo después, por si vienen varios
// juntos. Hay que llamarla directamente desde el toque: si venció el permiso, el navegador deja
// abrir la ventana de Google solo en ese momento.
function mostrarYEnviar() {
  redibujar();
  clearTimeout(espera);
  if (tokenVigente()) {
    sePuedeRenovar = true;
    espera = setTimeout(() => actualizar(), 500);
  } else if (sePuedeRenovar && navigator.onLine) {
    sePuedeRenovar = false; // si no se pudo, que no se abra una ventana con cada tilde
    actualizar(renovarToken);
  } else actualizar(); // avisa que el cambio quedó sin enviar
}

function editar(item, campos) {
  editarItem(item, campos);
  mostrarYEnviar();
}

lista.addEventListener("change", ({ target }) => {
  const { item } = target.closest(".item-container");
  editar(item, target.checked ? { completado: true } : { completado: false, noDisponible: false });
});

lista.addEventListener("click", ({ target }) => {
  if (!target.matches("button")) return;
  const { item } = target.closest(".item-container");
  if (target.matches(".eliminar-item")) eliminar(item);
  else editar(item, item.noDisponible ? { noDisponible: false } : { noDisponible: true, completado: true });
});

let eliminados = [];
let sePuedeDeshacer = () => false;

function eliminar(item) {
  eliminados = sePuedeDeshacer() ? [...eliminados, item] : [item];
  borrarItem(item);
  mostrarYEnviar();

  const texto = eliminados.length > 1 ? `Se eliminaron ${eliminados.length} items.` : `Se eliminó «${item.texto}».`;
  sePuedeDeshacer = mostrarCartel(texto, "Deshacer", () => {
    eliminados.filter(({ texto }) => !buscarItem(texto)).forEach(agregarItem);
    mostrarYEnviar();
  });
}

// ================== AGREGAR ==================
const itemNuevo = (texto) => ({
  texto,
  completado: false,
  seccion: form.elements.seccion.value.trim() || SECCION_COMUN,
  subseccion: form.elements.subseccion.value.trim(),
  noDisponible: false,
});

form.addEventListener("submit", (evento) => {
  evento.preventDefault();
  const campo = form.elements.texto;
  const texto = campo.value.trim();
  if (!texto) return;

  const repetido = buscarItem(texto);
  if (!repetido) agregarItem(itemNuevo(texto));
  campo.value = "";
  campo.focus();
  buscador.value = "";
  buscar();
  if (!repetido) mostrarYEnviar();

  const item = buscarItem(texto);
  const aviso = repetido ? `«${item.texto}» ya está en la lista.` : `Se agregó «${texto}».`;
  if (item.completado) mostrarCartel(aviso);
  else mostrarCartel(aviso, "Para comprar", () => editar(buscarItem(texto) ?? item, { completado: true }));
});

$("form-pegar").addEventListener("submit", (evento) => {
  evento.preventDefault();
  const textos = separarItems($("pegados").value);
  const antes = verLista().length;
  for (const texto of textos) if (!buscarItem(texto)) agregarItem(itemNuevo(texto));
  const nuevos = verLista().length - antes;
  const repetidos = textos.length - nuevos;

  $("pegados").value = "";
  if (nuevos) mostrarYEnviar();
  mostrarCartel(
    !nuevos ? "No hay nada nuevo para agregar: ya estaba todo en la lista."
    : `${nuevos === 1 ? "Se agregó 1 item" : `Se agregaron ${nuevos} items`}.`
      + (repetidos ? ` ${repetidos === 1 ? "Otro ya estaba" : `Otros ${repetidos} ya estaban`}.` : "")
  );
});

// Sugerencias: las secciones que ya se usan, y las subsecciones de la que está escrita
function sugerir() {
  const items = verLista();
  const actual = sinAcentos(form.elements.seccion.value.trim() || SECCION_COMUN);
  const llenar = (id, nombres) => {
    const distintos = new Map(nombres.filter(Boolean).map((nombre) => [sinAcentos(nombre), nombre]));
    $(id).replaceChildren(...[...distintos.values()].sort(comparar).map((nombre) => new Option(nombre)));
  };
  llenar("secciones", [...items.map(({ seccion }) => seccion), ...SECCIONES]);
  llenar("subsecciones", items.filter(({ seccion }) => sinAcentos(seccion) === actual).map(({ subseccion }) => subseccion));
}
form.addEventListener("focusin", sugerir);

form.elements.seccion.addEventListener("input", () => {
  form.elements.subseccion.value = ""; // era de otra sección
  sugerir();
});

// ================== BUSCAR ==================
let alturaPrevia = null; // dónde estaba la persona cuando empezó a buscar

function buscar() {
  const buscando = Boolean(buscador.value.trim());
  if (buscando) alturaPrevia ??= scrollY;
  $("btn-limpiar").hidden = !buscador.value;
  dibujar();

  if (!buscando) {
    if (alturaPrevia !== null) scrollTo(0, alturaPrevia);
    alturaPrevia = null;
  } else if (lista.getBoundingClientRect().top < 0 || visualViewport.height < 600) {
    lista.scrollIntoView(); // que los resultados queden a la vista, aunque el teclado tape media pantalla
  }
}
buscador.addEventListener("input", buscar);
buscador.addEventListener("keydown", ({ key }) => {
  if (key === "Enter") buscador.blur(); // cierra el teclado del teléfono, que tapa los resultados
});

$("btn-limpiar").addEventListener("click", () => {
  buscador.value = "";
  buscar();
  buscador.focus({ preventScroll: true });
});

// Tildar un item mientras se busca no tiene que cerrar el teclado
for (const zona of [lista, $("btn-limpiar")]) {
  zona.addEventListener("mousedown", (evento) => {
    if (document.activeElement === buscador) evento.preventDefault();
  });
}

// ================== COPIAR ==================
$("btn-copiar").addEventListener("click", async () => {
  const items = ordenarItems().map(({ item }) => item);
  if (!items.length) return mostrarCartel("No hay items para copiar.");
  try {
    await navigator.clipboard.writeText(ZONAS.flatMap(({ es }) => items.filter(es)).map(({ texto }) => texto).join("\n"));
    mostrarCartel("¡Lista copiada!");
  } catch {
    mostrarCartel("No se pudo copiar la lista.");
  }
});

// ================== INICIO ==================
dibujar(); // muestra enseguida la copia de la última visita
sinSaltosPorAvisos($("lugar-aviso"), lista);
alCambiarOtraPestana(redibujar);
iniciarConexion({
  nombre: "la lista",
  pendientes,
  hayCopia: () => verLista().length > 0,
  olvidar() {
    olvidar();
    dibujar();
  },
  async sincronizar(token) {
    await sincronizar(token);
    return redibujar;
  },
});

// Para poder abrir la página sin señal. Si el navegador no lo permite, todo lo demás anda igual.
window.addEventListener("load", () => navigator.serviceWorker?.register("./sw.js").catch(() => {}));

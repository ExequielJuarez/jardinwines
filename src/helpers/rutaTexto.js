// Ruta del Vino: convierte el texto que se escribe en el panel en bloques para la página.
// Formato (cada cosa en su propia línea):
//   ## Título de sección
//   **palabras en negrita**
//   07:30 | Título del paso | Detalle            → itinerario (hora, título y detalle)
//   - Algo que incluye                            → lista con tildes (¿Qué incluye?)
//   > Título | Detalle                            → recuadro destacado (varietales, tips…)
// Los párrafos se separan con una línea en blanco.

const escapar = (t) =>
  String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Texto seguro con **negritas**
const enLinea = (t) => escapar(t).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");

const ES_PASO = /^(\d{1,2}[:.]\d{2})\s*\|\s*([^|]+?)\s*(?:\|\s*(.*))?$/;

function bloques(texto) {
  const lineas = String(texto || "").replace(/\r\n?/g, "\n").split("\n");
  const salida = [];
  let parrafo = [];
  const cerrarParrafo = () => {
    if (parrafo.length) salida.push({ tipo: "p", html: enLinea(parrafo.join(" ")) });
    parrafo = [];
  };
  // Junta líneas seguidas del mismo tipo en un solo bloque
  const agregar = (tipo, item) => {
    const ultimo = salida[salida.length - 1];
    if (ultimo && ultimo.tipo === tipo) ultimo.items.push(item);
    else salida.push({ tipo, items: [item] });
  };

  for (const cruda of lineas) {
    const l = cruda.trim();
    if (!l) { cerrarParrafo(); continue; }
    let m;
    if ((m = l.match(/^#{2,3}\s+(.+)$/))) {
      cerrarParrafo();
      salida.push({ tipo: "h", html: enLinea(m[1]) });
    } else if ((m = l.match(ES_PASO))) {
      cerrarParrafo();
      agregar("itinerario", { hora: m[1].replace(".", ":"), titulo: enLinea(m[2]), html: enLinea(m[3] || "") });
    } else if ((m = l.match(/^[-•]\s+(.+)$/))) {
      cerrarParrafo();
      agregar("incluye", { html: enLinea(m[1]) });
    } else if ((m = l.match(/^>\s*(.+)$/))) {
      cerrarParrafo();
      const [titulo, ...resto] = m[1].split("|");
      agregar("recuadro", { titulo: enLinea(titulo.trim()), html: enLinea(resto.join("|").trim()) });
    } else {
      parrafo.push(l);
    }
  }
  cerrarParrafo();
  return salida;
}

// "Etiqueta: valor" por línea → [{ etiqueta, valor }]
const pares = (texto) =>
  String(texto || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const i = l.indexOf(":");
      return i > 0 ? { etiqueta: l.slice(0, i).trim(), valor: l.slice(i + 1).trim() } : { etiqueta: "", valor: l };
    });

// Una cosa por línea
const lista = (texto) => String(texto || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

// Ícono de cada chip según lo que dice (montaña para la altura, grupo para cupos…)
function iconoChip(t) {
  const s = t.toLowerCase();
  if (/m\.?\s?s\.?\s?n\.?\s?m|metros|altura/.test(s)) return "montana";
  if (/cupo|grupo|persona|lugares/.test(s)) return "grupo";
  if (/térmic|termic|sol|clima|temperatura/.test(s)) return "sol";
  if (/·|salta|catamarca|provincia|uva|varietal/.test(s)) return "uva";
  return "pin";
}

module.exports = { escapar, enLinea, bloques, pares, lista, iconoChip };

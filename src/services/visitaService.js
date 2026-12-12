// Visitas a la tienda: cuántas personas entran por día (día de Argentina) y cuántas páginas ven.
// Una persona = un navegador por día: se marca con la cookie "jwv" (solo guarda la fecha).
// No se cuentan los robots, las páginas del panel ni a los administradores.
const db = require("../model/database/models");

const ROBOTS = /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|preview|monitor|curl|wget|python|headless|lighthouse/i;

// "AAAA-MM-DD" de hace n días, en Argentina (UTC-3)
const diaArgentina = (n = 0) => new Date(Date.now() - 3 * 3600 * 1000 - n * 86400000).toISOString().slice(0, 10);
// "HH:MM" de ahora en Argentina
const horaArgentina = () => new Date(Date.now() - 3 * 3600 * 1000).toISOString().slice(11, 16);

function leerCookie(req, nombre) {
  const par = String(req.headers.cookie || "").split(/;\s*/).find((c) => c.startsWith(nombre + "="));
  return par ? decodeURIComponent(par.slice(nombre.length + 1)) : "";
}

// Middleware: cuenta las páginas que se abren en el navegador
function registrar(req, res, next) {
  const esPagina =
    req.method === "GET" &&
    !req.path.startsWith("/admin") &&
    String(req.headers.accept || "").includes("text/html") &&
    !ROBOTS.test(req.headers["user-agent"] || "");
  const rol = req.session?.usuarioLogueado?.rol;
  if (!esPagina || rol === "admin" || rol === "superadmin") return next();

  const fecha = diaArgentina();
  const nueva = leerCookie(req, "jwv") !== fecha;
  if (nueva) res.cookie("jwv", fecha, { maxAge: 2 * 24 * 3600 * 1000, httpOnly: true, sameSite: "lax" });
  db.sequelize
    .query(
      "INSERT INTO visitas (fecha, personas, paginas) VALUES (?, ?, 1) ON DUPLICATE KEY UPDATE personas = personas + VALUES(personas), paginas = paginas + 1",
      { replacements: [fecha, nueva ? 1 : 0] }
    )
    .catch((e) => console.error("No se pudo contar la visita:", e.message));
  next();
}

// Para el resumen del panel: total del período, hoy y una fila por día (del más viejo a hoy)
async function resumen(dias) {
  const desde = diaArgentina(dias - 1);
  const [filas] = await db.sequelize.query("SELECT DATE_FORMAT(fecha, '%Y-%m-%d') AS fecha, personas, paginas FROM visitas WHERE fecha >= ?", {
    replacements: [desde],
  });
  const porFecha = new Map(filas.map((f) => [f.fecha, f]));
  const serie = Array.from({ length: dias }, (_, i) => {
    const fecha = diaArgentina(dias - 1 - i);
    const f = porFecha.get(fecha);
    return { fecha, personas: f ? Number(f.personas) : 0, paginas: f ? Number(f.paginas) : 0 };
  });
  return {
    personas: serie.reduce((a, d) => a + d.personas, 0),
    paginas: serie.reduce((a, d) => a + d.paginas, 0),
    hoy: serie[serie.length - 1].personas,
    serie,
    actualizado: horaArgentina(),
  };
}

module.exports = { registrar, resumen };

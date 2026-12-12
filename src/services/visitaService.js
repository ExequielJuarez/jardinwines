// Visitas a la tienda: cuántas personas entran por día (y cuántas páginas ven).
// Una persona = un navegador por día: se marca con la cookie "jwv" (solo guarda la fecha).
// No se cuentan los robots, las páginas del panel ni a los administradores.
const db = require("../model/database/models");

const ROBOTS = /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|preview|monitor|curl|wget|python|headless|lighthouse/i;

// Fecha de hoy en Argentina (UTC-3), "AAAA-MM-DD"
const hoy = () => new Date(Date.now() - 3 * 3600 * 1000).toISOString().slice(0, 10);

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

  const fecha = hoy();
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

// Para el resumen del panel: hoy y el total de los últimos "dias" días
async function resumen(dias) {
  const fecha = hoy();
  const [[fila]] = await db.sequelize.query(
    `SELECT COALESCE(SUM(personas), 0) AS personas, COALESCE(SUM(paginas), 0) AS paginas,
            COALESCE(SUM(CASE WHEN fecha = ? THEN personas END), 0) AS hoy
       FROM visitas WHERE fecha > DATE_SUB(?, INTERVAL ? DAY)`,
    { replacements: [fecha, fecha, dias] }
  );
  return { personas: Number(fila.personas), paginas: Number(fila.paginas), hoy: Number(fila.hoy) };
}

module.exports = { registrar, resumen };

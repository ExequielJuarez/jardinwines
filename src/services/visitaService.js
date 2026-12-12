// Visitas a la tienda: cuántas personas entran por día y por hora (hora de Argentina), y cuántas páginas ven.
// Una persona = un navegador. Se reconoce con dos cookies que solo guardan la fecha y la hora:
//   jwv = "AAAA-MM-DD" (ya contado hoy) · jwh = "AAAA-MM-DD HH" (ya contado en esta hora)
// No se cuentan los robots, las páginas del panel ni a los administradores.
const db = require("../model/database/models");

const ROBOTS = /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|preview|monitor|curl|wget|python|headless|lighthouse/i;

// Fecha y hora de Argentina (UTC-3)
function ahoraArgentina() {
  const iso = new Date(Date.now() - 3 * 3600 * 1000).toISOString();
  return { fecha: iso.slice(0, 10), hora: Number(iso.slice(11, 13)) };
}
// "AAAA-MM-DD" de hace n días (Argentina)
const diaArgentina = (n = 0) => new Date(Date.now() - 3 * 3600 * 1000 - n * 86400000).toISOString().slice(0, 10);

function leerCookie(req, nombre) {
  const par = String(req.headers.cookie || "").split(/;\s*/).find((c) => c.startsWith(nombre + "="));
  return par ? decodeURIComponent(par.slice(nombre.length + 1)) : "";
}

const guardar = (sql, valores) =>
  db.sequelize.query(sql, { replacements: valores }).catch((e) => console.error("No se pudo contar la visita:", e.message));

// Middleware: cuenta las páginas que se abren en el navegador
function registrar(req, res, next) {
  const esPagina =
    req.method === "GET" &&
    !req.path.startsWith("/admin") &&
    String(req.headers.accept || "").includes("text/html") &&
    !ROBOTS.test(req.headers["user-agent"] || "");
  const rol = req.session?.usuarioLogueado?.rol;
  if (!esPagina || rol === "admin" || rol === "superadmin") return next();

  const { fecha, hora } = ahoraArgentina();
  const marcaHora = `${fecha} ${String(hora).padStart(2, "0")}`;
  const nuevaDia = leerCookie(req, "jwv") !== fecha;
  const nuevaHora = leerCookie(req, "jwh") !== marcaHora;
  const opciones = { maxAge: 2 * 24 * 3600 * 1000, httpOnly: true, sameSite: "lax" };
  if (nuevaDia) res.cookie("jwv", fecha, opciones);
  if (nuevaHora) res.cookie("jwh", marcaHora, opciones);

  guardar(
    "INSERT INTO visitas (fecha, personas, paginas) VALUES (?, ?, 1) ON DUPLICATE KEY UPDATE personas = personas + VALUES(personas), paginas = paginas + 1",
    [fecha, nuevaDia ? 1 : 0]
  );
  guardar(
    "INSERT INTO visitas_hora (fecha, hora, personas, paginas) VALUES (?, ?, ?, 1) ON DUPLICATE KEY UPDATE personas = personas + VALUES(personas), paginas = paginas + 1",
    [fecha, hora, nuevaHora ? 1 : 0]
  );
  next();
}

// Para el resumen del panel: hoy, el total de los últimos "dias" días
// y las 24 horas del día elegido ("hoy" o "ayer")
async function resumen(dias, dia = "hoy") {
  const fecha = diaArgentina(0);
  const fechaHoras = dia === "ayer" ? diaArgentina(1) : fecha;
  const [[[fila]], [filasHora]] = await Promise.all([
    db.sequelize.query(
      `SELECT COALESCE(SUM(personas), 0) AS personas, COALESCE(SUM(paginas), 0) AS paginas,
              COALESCE(SUM(CASE WHEN fecha = ? THEN personas END), 0) AS hoy
         FROM visitas WHERE fecha > DATE_SUB(?, INTERVAL ? DAY)`,
      { replacements: [fecha, fecha, dias] }
    ),
    db.sequelize.query("SELECT hora, personas, paginas FROM visitas_hora WHERE fecha = ?", { replacements: [fechaHoras] }),
  ]);
  const horas = Array.from({ length: 24 }, (_, h) => {
    const f = filasHora.find((x) => Number(x.hora) === h);
    return { hora: h, personas: f ? Number(f.personas) : 0, paginas: f ? Number(f.paginas) : 0 };
  });
  return {
    personas: Number(fila.personas),
    paginas: Number(fila.paginas),
    hoy: Number(fila.hoy),
    dia: dia === "ayer" ? "ayer" : "hoy",
    horaActual: dia === "ayer" ? null : ahoraArgentina().hora,
    horas,
  };
}

module.exports = { registrar, resumen };

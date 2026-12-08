// Solo deja pasar a administradores (admin o superadmin).
// Si no inició sesión lo manda al login (y después vuelve acá).
// El rol se vuelve a leer de la base en cada pedido: si a alguien le sacan el permiso
// o le borran la cuenta, deja de entrar al panel en el acto (no espera a que venza la sesión).
const { esAdmin } = require("../helpers/roles");
const db = require("../model/database/models");

// Pedidos en segundo plano (fetch, avisos en vivo): se les responde con un código, no con una página
const pideJson = (req) =>
  req.xhr || String(req.get("accept") || "").includes("text/event-stream") || req.accepts(["html", "json"]) === "json";

module.exports = async (req, res, next) => {
  const usuario = req.session.usuarioLogueado;
  if (!usuario) {
    if (pideJson(req)) return res.status(401).json({ ok: false, mensaje: "Tu sesión venció. Volvé a iniciar sesión." });
    return res.redirect(`/login?volver=${encodeURIComponent(req.originalUrl)}`);
  }

  const actual = await db.Usuario.findByPk(usuario.id, { attributes: ["id", "rol"], raw: true });
  if (!actual || !esAdmin(actual)) {
    // Ya no es admin: se le baja el rol en la sesión (o se la cierra si la cuenta no existe)
    if (!actual) delete req.session.usuarioLogueado;
    else req.session.usuarioLogueado = { ...usuario, rol: actual.rol };
    if (pideJson(req)) return res.status(403).json({ ok: false, mensaje: "No tenés permiso para el panel de administración." });
    req.session.flash = "No tenés permiso para entrar al panel de administración.";
    return res.redirect("/");
  }
  // Si cambió de admin a superadmin (o al revés) la sesión se pone al día
  if (actual.rol !== usuario.rol) req.session.usuarioLogueado = { ...usuario, rol: actual.rol };
  next();
};

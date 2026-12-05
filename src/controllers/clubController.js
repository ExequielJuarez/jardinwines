// Club Wines
//   Público:  GET /club (beneficios + formulario) · POST /club (suscribirse)
//   Panel:    GET /admin/club (suscriptos) · PATCH /admin/club/:id (cambiar estado)
const club = require("../data/club");
const clubService = require("../services/clubService");
const productoService = require("../services/productoService");
const pedidoService = require("../services/pedidoService");
const notificaciones = require("../services/notificacionService");

const MAX_POR_HORA = 5;

function validar(d) {
  const errores = {};
  if (d.nombre.length < 2 || d.nombre.length > 40) errores.nombre = { msg: "Ingresá tu nombre" };
  if (d.apellido.length < 2 || d.apellido.length > 40) errores.apellido = { msg: "Ingresá tu apellido" };
  if (!/^\d{7,8}$/.test(d.dni)) errores.dni = { msg: "Ingresá tu DNI (7 u 8 números, sin puntos)" };
  if (d.direccion.length < 5 || d.direccion.length > 160) errores.direccion = { msg: "Ingresá tu dirección (calle, número y ciudad)" };
  return errores;
}

function renderClub(res, { datos = {}, errores = {}, listo = null, status = 200 } = {}) {
  res.status(status).render("club", {
    titulo: "Club Wines",
    descripcion: club.bajada,
    estilo: "club",
    navActivo: "club",
    club,
    datos,
    errores,
    listo,
  });
}

module.exports = {
  ver(req, res) {
    const u = req.session.usuarioLogueado;
    renderClub(res, { datos: u ? { nombre: u.nombre || "", apellido: u.apellido || "" } : {} });
  },

  async suscribir(req, res) {
    const b = req.body;
    const datos = {
      nombre: String(b.nombre || "").trim().replace(/\s+/g, " "),
      apellido: String(b.apellido || "").trim().replace(/\s+/g, " "),
      dni: String(b.dni || "").replace(/\D/g, ""),
      direccion: String(b.direccion || "").trim().replace(/\s+/g, " "),
    };

    const errores = validar(datos);
    if (Object.keys(errores).length) return renderClub(res, { datos, errores, status: 422 });

    // Freno contra envíos repetidos desde la misma sesión
    const ahora = Date.now();
    req.session.clubEnvios = (req.session.clubEnvios || []).filter((t) => ahora - t < 60 * 60 * 1000);
    if (req.session.clubEnvios.length >= MAX_POR_HORA) {
      return renderClub(res, { datos, errores: { general: { msg: "Ya enviaste varias suscripciones. Si necesitás ayuda, escribinos por WhatsApp." } }, status: 429 });
    }

    const r = await clubService.suscribir({ ...datos, usuarioId: req.session.usuarioLogueado?.id || null });
    if (r.yaExiste) {
      return renderClub(res, { datos, errores: { dni: { msg: "Ese DNI ya está suscripto al Club Wines." } }, status: 409 });
    }
    req.session.clubEnvios.push(ahora);
    notificaciones.nuevoSocio(r.suscripcion); // aviso en vivo en el panel
    renderClub(res, { listo: r.suscripcion });
  },

  // ── Panel ────────────────────────────────────────────────
  async verAdmin(req, res) {
    const estado = String(req.query.estado || "");
    const q = String(req.query.q || "").slice(0, 60);
    const [lista, conteo, totalProductos, pedidosPendientes] = await Promise.all([
      clubService.listar({ estado, q }),
      clubService.conteo(),
      productoService.total(),
      pedidoService.pendientes(),
    ]);
    res.render("admin/club", {
      titulo: "Club Wines",
      estilo: ["admin", "admin-club"],
      seccion: "club",
      usuario: req.session.usuarioLogueado,
      totalProductos,
      pedidosPendientes,
      lista,
      conteo,
      filtro: { estado, q },
    });
  },

  async cambiarEstado(req, res) {
    const s = await clubService.cambiarEstado(req.params.id, req.body.estado);
    const nombres = { pendiente: "pendiente", activa: "activa", baja: "dada de baja" };
    req.session.flash = s ? `${s.nombre} ${s.apellido}: suscripción ${nombres[s.estado]}.` : "No se pudo actualizar la suscripción.";
    res.redirect("/admin/club" + (req.body.volver ? "?" + String(req.body.volver).replace(/[^\w=&%-]/g, "") : ""));
  },
};

// Club Wines
//   Público:  GET /club (beneficios + formulario) · POST /club (suscribirse)
//   Panel:    GET /admin/club (suscriptos) · PATCH /admin/club/:id (cambiar estado) · POST /admin/club/:id/renovar (un mes más)
const club = require("../data/club");
const clubService = require("../services/clubService");
const productoService = require("../services/productoService");
const pedidoService = require("../services/pedidoService");
const notificaciones = require("../services/notificacionService");

const MAX_POR_HORA = 5;

const limpio = (t, max) => String(t || "").trim().replace(/\s+/g, " ").slice(0, max);
const una = (lista) => (Array.isArray(lista) ? lista : lista ? [lista] : []);

// Lee el formulario (las mismas preguntas del formulario de Google)
function leer(b) {
  const tipos = una(b.tiposVino).filter((t) => club.form.tiposVino.includes(t));
  return {
    email: limpio(b.email, 120).toLowerCase(),
    nombre: limpio(b.nombre, 80),
    celular: limpio(b.celular, 30),
    direccion: limpio(b.direccion, 160),
    horarioEntrega: limpio(b.horarioEntrega, 120),
    nacimiento: limpio(b.nacimiento, 10),
    instagram: limpio(b.instagram, 60),
    tiposVino: tipos.includes("Todos") ? "Todos" : tipos.join(", "),
    fichas: club.form.fichas.includes(b.fichas) ? b.fichas : "",
    eleccion: club.form.eleccion[b.eleccion] ? b.eleccion : "",
    experiencia: club.form.experiencia[b.experiencia] ? b.experiencia : "",
    plan: club.codigosPlan().includes(b.plan) ? b.plan : "",
  };
}

function edad(nacimiento) {
  const n = new Date(nacimiento + "T12:00:00");
  const h = new Date();
  return h.getFullYear() - n.getFullYear() - (h.getMonth() < n.getMonth() || (h.getMonth() === n.getMonth() && h.getDate() < n.getDate()) ? 1 : 0);
}

function validar(d) {
  const e = {};
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email)) e.email = { msg: "Ingresá un correo válido" };
  if (d.nombre.length < 5 || !d.nombre.includes(" ")) e.nombre = { msg: "Ingresá tu nombre y apellido" };
  if (d.celular.replace(/\D/g, "").length < 8) e.celular = { msg: "Ingresá tu celular con característica" };
  if (d.direccion.length < 5) e.direccion = { msg: "Ingresá tu dirección completa" };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.nacimiento) || isNaN(new Date(d.nacimiento))) e.nacimiento = { msg: "Ingresá tu fecha de nacimiento" };
  else if (edad(d.nacimiento) < 18) e.nacimiento = { msg: "Tenés que ser mayor de 18 años" };
  else if (edad(d.nacimiento) > 110) e.nacimiento = { msg: "Revisá la fecha" };
  if (!d.experiencia) e.experiencia = { msg: "Elegí tu nivel de experiencia" };
  if (!d.plan) e.plan = { msg: "Elegí un plan" };
  return e;
}

function renderClub(res, { datos = {}, errores = {}, listo = null, status = 200 } = {}) {
  res.status(status).render("club", {
    titulo: "Club Wines",
    descripcion: club.bajada,
    estilo: "club",
    planPorCodigo: club.planPorCodigo,
    negrita: require("../helpers/rutaTexto").enLinea,
    codigosPlan: club.codigosPlan(),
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
    const plan = club.codigosPlan().includes(req.query.plan) ? req.query.plan : "";
    renderClub(res, { datos: { plan, ...(u ? { nombre: [u.nombre, u.apellido].filter(Boolean).join(" "), email: u.email || "" } : {}) } });
  },

  async suscribir(req, res) {
    const datos = leer(req.body);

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
      return renderClub(res, { datos, errores: { email: { msg: "Ese correo ya está anotado en el Club Wines." } }, status: 409 });
    }
    req.session.clubEnvios.push(ahora);
    notificaciones.nuevoSocio(r.suscripcion); // aviso en vivo en el panel
    renderClub(res, { listo: r.suscripcion });
  },

  // ── Panel ────────────────────────────────────────────────
  async verAdmin(req, res) {
    const estado = String(req.query.estado || "");
    const q = String(req.query.q || "").slice(0, 60);
    const rango = require("../helpers/rangoFechas").leer(req.query);
    const [lista, conteo, totalProductos, pedidosPendientes] = await Promise.all([
      clubService.listar({ estado, q, rango }),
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
      filtro: { estado, q, ...rango },
    });
  },

  async cambiarEstado(req, res) {
    const s = await clubService.cambiarEstado(req.params.id, req.body.estado);
    const nombres = { pendiente: "pendiente", activa: "activa", baja: "dada de baja" };
    const vence = s && s.estado === "activa" && s.venceEn ? ` hasta el ${s.venceEn.split("-").reverse().join("/")}` : "";
    req.session.flash = s ? `${s.nombre}: suscripción ${nombres[s.estado]}${vence}.` : "No se pudo actualizar la suscripción.";
    res.redirect(volverA(req));
  },

  // Cobraste el mes siguiente: se suma un mes al vencimiento
  async renovar(req, res) {
    const s = await clubService.renovar(req.params.id);
    req.session.flash = s ? `${s.nombre}: renovada hasta el ${s.venceEn.split("-").reverse().join("/")}.` : "No se pudo renovar (la membresía gratuita no vence).";
    res.redirect(volverA(req));
  },
};

function volverA(req) {
  return "/admin/club" + (req.body.volver ? "?" + String(req.body.volver).replace(/[^\w=&%-]/g, "") : "");
}

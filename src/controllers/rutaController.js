// Ruta del Vino de Altura
//   Tienda: GET /ruta-del-vino (novedades y actividades) · GET /ruta-del-vino/:slug (una publicación)
//   Panel:  /admin/ruta (lista) · nueva · editar · borrar
const fs = require("fs");
const path = require("path");
const ruta = require("../data/ruta");
const publicaciones = require("../services/publicacionService");
const productoService = require("../services/productoService");
const pedidoService = require("../services/pedidoService");

const CARPETA_PUBLICA = path.join(__dirname, "../../public");
const borrarImagen = (r) => {
  if (r && r.startsWith("/img/productos/")) fs.unlink(path.join(CARPETA_PUBLICA, r), () => {});
};
const borrarSubidas = (req) => (req.files || []).forEach((f) => borrarImagen(`/img/productos/${f.filename}`));

// Textos de "uno por línea": sin líneas vacías y con un máximo
const limpiarLineas = (t, max) =>
  String(t || "").replace(/\r\n?/g, "\n").split("\n").map((l) => l.trim().replace(/\s+/g, " ").slice(0, 160)).filter(Boolean).slice(0, max).join("\n");

// Limpia y valida lo que llega del formulario del panel
function leer(body) {
  const d = {
    tipo: publicaciones.TIPOS.includes(body.tipo) ? body.tipo : "novedad",
    titulo: String(body.titulo || "").trim().replace(/\s+/g, " "),
    resumen: String(body.resumen || "").trim().replace(/\s+/g, " "),
    contenido: String(body.contenido || "").replace(/\r\n?/g, "\n").trim(),
    fecha: String(body.fecha || "").trim(),
    hora: String(body.hora || "").trim().slice(0, 5),
    lugar: String(body.lugar || "").trim().replace(/\s+/g, " "),
    publicada: [true, "true", "1", "on"].includes(body.publicada),
    categoria: String(body.categoria || "").trim().replace(/\s+/g, " ").slice(0, 60),
    copete: String(body.copete || "").trim().replace(/\s+/g, " "),
    textoFoto: String(body.textoFoto || "").trim().replace(/\s+/g, " ").slice(0, 140),
    chips: limpiarLineas(body.chips, 6),
    datos: limpiarLineas(body.datos, 2),
    fichaTitulo: String(body.fichaTitulo || "").trim().replace(/\s+/g, " ").slice(0, 80),
    ficha: limpiarLineas(body.ficha, 10),
    ctaTitulo: String(body.ctaTitulo || "").trim().replace(/\s+/g, " ").slice(0, 80),
    ctaTexto: String(body.ctaTexto || "").trim().replace(/\s+/g, " ").slice(0, 255),
  };
  const e = {};
  if (d.titulo.length < 3 || d.titulo.length > 120) e.titulo = { msg: "Escribí un título (3 a 120 letras)" };
  if (d.resumen.length > 400) e.resumen = { msg: "Máximo 400 letras" };
  if (d.contenido.length > 8000) e.contenido = { msg: "Máximo 8000 letras" };
  if (d.copete.length > 300) e.copete = { msg: "Máximo 300 letras" };
  if (!d.resumen && !d.contenido) e.contenido = { msg: "Escribí el texto de la publicación" };
  if (d.tipo === "actividad") {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.fecha)) e.fecha = { msg: "Elegí el día de la actividad" };
    if (d.hora && !/^([01]\d|2[0-3]):[0-5]\d$/.test(d.hora)) e.hora = { msg: "Hora inválida" };
    if (d.lugar.length > 120) e.lugar = { msg: "Máximo 120 letras" };
  }
  return { datos: d, errores: e };
}

async function base(req, extra) {
  const [totalProductos, pedidosPendientes] = await Promise.all([productoService.total(), pedidoService.pendientes()]);
  return { usuario: req.session.usuarioLogueado, totalProductos, pedidosPendientes, seccion: "ruta", estilo: ["admin", "admin-ruta"], ...extra };
}

async function renderForm(res, req, { publicacion = null, datos, errores = {}, status = 200 }) {
  res.status(status).render("admin/ruta-form", await base(req, { titulo: publicacion ? "Editar publicación" : "Nueva publicación", estilo: ["admin", "admin-producto-form", "admin-ruta"], publicacion, datos, errores }));
}

module.exports = {
  // ── Tienda ───────────────────────────────────────────────
  async ver(req, res) {
    const { proximas, novedades } = await publicaciones.paraTienda();
    res.render("ruta", { titulo: ruta.titulo, descripcion: ruta.bajada, estilo: "ruta", navActivo: "ruta", ruta, lista: [...proximas, ...novedades] });
  },

  async verUna(req, res, next) {
    const p = await publicaciones.porSlug(req.params.slug);
    if (!p) return next(); // → página no encontrada
    // Otras 3 para seguir leyendo (las próximas actividades primero, después las novedades)
    const { proximas, novedades } = await publicaciones.paraTienda();
    const otras = [...proximas, ...novedades].filter((o) => o.id !== p.id).slice(0, 3);
    res.render("ruta-publicacion", { titulo: p.titulo, descripcion: p.copete || p.resumen || ruta.bajada, estilo: "ruta", navActivo: "ruta", ruta, p, otras });
  },

  // ── Panel ────────────────────────────────────────────────
  async listar(req, res) {
    res.render("admin/ruta", await base(req, { titulo: "Ruta del Vino", lista: await publicaciones.listar() }));
  },

  async nueva(req, res) {
    const tipo = req.query.tipo === "actividad" ? "actividad" : "novedad";
    await renderForm(res, req, { datos: { tipo, publicada: true, hora: tipo === "actividad" ? "10:00" : "" } });
  },

  async crear(req, res) {
    const { datos, errores } = leer(req.body);
    if (req.errorImagen) errores.imagen = { msg: req.errorImagen };
    if (Object.keys(errores).length) {
      borrarSubidas(req);
      return renderForm(res, req, { datos, errores, status: 422 });
    }
    const imagen = req.files[0] ? `/img/productos/${req.files[0].filename}` : null;
    (req.files || []).slice(1).forEach((f) => borrarImagen(`/img/productos/${f.filename}`));
    const p = await publicaciones.crear(datos, imagen);
    req.session.flash = `"${p.titulo}" ${p.publicada ? "publicada" : "guardada como borrador"}.`;
    res.redirect("/admin/ruta");
  },

  async editar(req, res) {
    const p = await publicaciones.obtener(req.params.id);
    if (!p) return res.redirect("/admin/ruta");
    await renderForm(res, req, { publicacion: p, datos: p });
  },

  async actualizar(req, res) {
    const actual = await publicaciones.obtener(req.params.id);
    if (!actual) return res.redirect("/admin/ruta");
    const { datos, errores } = leer(req.body);
    if (req.errorImagen) errores.imagen = { msg: req.errorImagen };
    if (Object.keys(errores).length) {
      borrarSubidas(req);
      return renderForm(res, req, { publicacion: actual, datos: { ...datos, imagen: actual.imagen }, errores, status: 422 });
    }
    const imagen = req.files[0] ? `/img/productos/${req.files[0].filename}` : null;
    (req.files || []).slice(1).forEach((f) => borrarImagen(`/img/productos/${f.filename}`));
    const r = await publicaciones.actualizar(actual.id, datos, { imagen, quitarImagen: req.body.quitarImagen === "1" });
    borrarImagen(r.imagenVieja);
    req.session.flash = `"${r.publicacion.titulo}" guardada.`;
    res.redirect("/admin/ruta");
  },

  async eliminar(req, res) {
    const p = await publicaciones.eliminar(req.params.id);
    if (p) {
      borrarImagen(p.imagen);
      req.session.flash = `"${p.titulo}" eliminada.`;
    }
    res.redirect("/admin/ruta");
  },
};

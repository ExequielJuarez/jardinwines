// Panel → Catas: crear, editar y borrar catas (con foto, fecha, hora y cupos).
const fs = require("fs");
const path = require("path");
const cataService = require("../services/cataService");
const productoService = require("../services/productoService");
const pedidoService = require("../services/pedidoService");

const CARPETA_PUBLICA = path.join(__dirname, "../../public");
const borrarImagen = (ruta) => {
  if (ruta && ruta.startsWith("/img/productos/")) fs.unlink(path.join(CARPETA_PUBLICA, ruta), () => {});
};
const borrarSubidas = (req) => req.files.forEach((f) => borrarImagen(`/img/productos/${f.filename}`));

async function base(req, extra) {
  const [totalProductos, pedidosPendientes] = await Promise.all([productoService.total(), pedidoService.pendientes()]);
  return { usuario: req.session.usuarioLogueado, totalProductos, pedidosPendientes, seccion: "catas", ...extra };
}

// Limpia y valida lo que llega del formulario
function leer(body) {
  const d = {
    titulo: String(body.titulo || "").trim().replace(/\s+/g, " "),
    fecha: String(body.fecha || "").trim(),
    hora: String(body.hora || "").trim().slice(0, 5),
    sommelier: String(body.sommelier || "").trim().replace(/\s+/g, " "),
    bodegas: String(body.bodegas || "").trim().replace(/\s+/g, " "),
    descripcion: String(body.descripcion || "").replace(/\r\n?/g, "\n").trim(),
    precio: Math.round(Number(String(body.precio || "").replace(/[$\s]/g, ""))),
    cupos: Number(body.cupos),
  };
  const e = {};
  if (d.titulo.length < 3 || d.titulo.length > 120) e.titulo = { msg: "Escribí el nombre de la cata (3 a 120 letras)" };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.fecha)) e.fecha = { msg: "Elegí la fecha" };
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(d.hora)) e.hora = { msg: "Elegí la hora" };
  if (d.sommelier.length > 80) e.sommelier = { msg: "Máximo 80 letras" };
  if (d.bodegas.length > 200) e.bodegas = { msg: "Máximo 200 letras" };
  if (d.descripcion.length < 10 || d.descripcion.length > 600) e.descripcion = { msg: "Contá de qué se trata (10 a 600 letras)" };
  if (!(d.precio > 0)) e.precio = { msg: "Ingresá el precio por persona" };
  if (!Number.isInteger(d.cupos) || d.cupos < 0 || d.cupos > 5000) e.cupos = { msg: "Ingresá la cantidad de cupos (0 o más)" };
  return { datos: d, errores: e };
}

const imagenes = (req) => ({
  nuevas: req.files.map((f) => `/img/productos/${f.filename}`),
  // Si se sube una foto nueva reemplaza a la anterior
  quitar: req.files.length && req.cataActual ? req.cataActual.imagenes.map((i) => i.id) : [],
  principal: req.files.length ? "n-0" : "",
});

async function render(res, req, { cata = null, datos, errores = {}, status = 200 }) {
  res.status(status).render("admin/cata-form", await base(req, { titulo: cata ? "Editar cata" : "Nueva cata", estilo: ["admin", "admin-producto-form", "catas", "admin-catas"], cata, datos, errores }));
}

module.exports = {
  async listar(req, res) {
    const [catas, reservados] = await Promise.all([cataService.listar(), cataService.lugaresReservados()]);
    catas.forEach((c) => (c.vendidas = reservados[c.id] || 0));
    const rango = require("../helpers/rangoFechas").leer(req.query);
    const enRango = catas.filter((c) => (!rango.desde || String(c.fecha) >= rango.desde) && (!rango.hasta || String(c.fecha) <= rango.hasta));
    res.render("admin/catas", await base(req, { titulo: "Catas", estilo: ["admin", "catas", "admin-catas"], filtros: rango, proximas: enRango.filter((c) => !c.pasada), pasadas: enRango.filter((c) => c.pasada).reverse() }));
  },

  async nueva(req, res) {
    await render(res, req, { datos: { cupos: 20, hora: "20:30" } });
  },

  async crear(req, res) {
    const { datos, errores } = leer(req.body);
    if (req.errorImagen) errores.imagen = { msg: req.errorImagen };
    if (!req.files.length && !errores.imagen) errores.imagen = { msg: "Subí una foto para la tarjeta" };
    if (Object.keys(errores).length) {
      borrarSubidas(req);
      return render(res, req, { datos, errores, status: 422 });
    }
    const cata = await cataService.crear(datos, imagenes(req));
    req.session.flash = `Cata "${cata.titulo}" creada.`;
    res.redirect("/admin/catas");
  },

  async editar(req, res) {
    const cata = await cataService.obtener(req.params.id);
    if (!cata) return res.redirect("/admin/catas");
    await render(res, req, { cata, datos: cata });
  },

  async actualizar(req, res) {
    const cata = await cataService.obtener(req.params.id);
    if (!cata) return res.redirect("/admin/catas");
    const { datos, errores } = leer(req.body);
    if (req.errorImagen) errores.imagen = { msg: req.errorImagen };
    if (Object.keys(errores).length) {
      borrarSubidas(req);
      return render(res, req, { cata, datos, errores, status: 422 });
    }
    req.cataActual = cata;
    const r = await cataService.actualizar(cata.id, datos, imagenes(req));
    r.rutasBorradas.forEach(borrarImagen);
    req.session.flash = `Cata "${datos.titulo}" guardada.`;
    res.redirect("/admin/catas");
  },

  // Lista de reservas de una cata, con los datos de cada persona
  async reservas(req, res) {
    const r = await cataService.reservas(req.params.id);
    if (!r) return res.redirect("/admin/catas");
    res.render("admin/cata-reservas", await base(req, { titulo: "Reservas · " + r.cata.titulo, estilo: ["admin", "admin-catas"], ...r }));
  },

  // Cancelar (devuelve los lugares) o volver a confirmar una reserva
  async cambiarEstadoReserva(req, res) {
    const r = await cataService.cambiarEstadoReserva(req.params.id, req.body.estado);
    const cataId = String(req.body.cata || "").replace(/\D/g, "");
    if (r.error === "sinLugar") req.session.flash = "No quedan cupos para volver a confirmar esa reserva.";
    else if (r.error) req.session.flash = "No se pudo actualizar la reserva.";
    else {
      const { nombre, apellido, lugares, estado } = r.reserva;
      const que = {
        confirmada: "confirmada",
        cancelada: `cancelada: se liberaron ${lugares} ${lugares === 1 ? "lugar" : "lugares"}`,
        pendiente: "reactivada (queda pendiente)",
      }[estado];
      req.session.flash = `Reserva de ${nombre} ${apellido} ${que}.`;
    }
    res.redirect(cataId ? `/admin/catas/${cataId}/reservas` : "/admin/catas");
  },

  async eliminar(req, res) {
    try {
      const cata = await cataService.eliminar(req.params.id);
      if (cata) {
        cata.imagenes.forEach((i) => borrarImagen(i.ruta));
        req.session.flash = `Cata "${cata.titulo}" eliminada.`;
      }
    } catch (error) {
      req.session.flash = "No se pudo borrar la cata.";
    }
    res.redirect("/admin/catas");
  },
};

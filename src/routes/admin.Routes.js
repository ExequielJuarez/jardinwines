const express = require("express");
const router = express.Router();

const soloAdmin = require("../middlewares/soloAdmin");
const soloSuperAdmin = require("../middlewares/soloSuperAdmin");
const subirImagenes = require("../middlewares/subirImagenes");
const productoValidator = require("../validations/productoValidator");
const admin = require("../controllers/adminController");
const notificaciones = require("../controllers/notificacionesController");
const subirImagenesInicio = require("../middlewares/subirImagenesInicio");
const inicio = require("../controllers/inicioAdminController");
const categorias = require("../controllers/categoriasAdminController");
const arrepentimientos = require("../controllers/arrepentimientosAdminController");
const arrepentimientoService = require("../services/arrepentimientoService");
const multer = require("multer");

// La vista previa recibe solo textos (las fotos nuevas se muestran desde el navegador)
const soloCampos = (req, res, next) =>
  multer({ limits: { fields: 400, fieldSize: 20 * 1024 } }).none()(req, res, (err) =>
    err ? res.status(400).send("No se pudo armar la vista previa") : next()
  );

// Todo el panel requiere un administrador (admin o superadmin)
router.use(soloAdmin);

// Solicitudes de arrepentimiento sin resolver (número en el menú lateral)
router.use(async (req, res, next) => {
  res.locals.arrepentimientosPendientes = await arrepentimientoService.pendientes();
  next();
});

// Numeritos del menú: notificaciones sin ver de cada sección.
// Al abrir una sección (página, no pedidos JSON) se dan por vistas las suyas.
const notificacionService = require("../services/notificacionService");
const SECCIONES_PANEL = ["pedidos", "productos", "catas", "club", "arrepentimientos"];
router.use(async (req, res, next) => {
  try {
    const seccion = req.path.split("/")[1];
    if (req.method === "GET" && SECCIONES_PANEL.includes(seccion) && !req.xhr && !String(req.get("accept") || "").includes("application/json")) {
      await notificacionService.marcarSeccionLeida(seccion);
    }
    res.locals.notifSecciones = await notificacionService.porSeccion();
  } catch (e) {
    res.locals.notifSecciones = {};
  }
  next();
});

router.get("/", admin.dashboard);

// ── Productos ──────────────────────────────────────────────
router.get("/productos", admin.productos);
router.get("/productos/nuevo", admin.nuevo);
router.post("/productos", subirImagenes, productoValidator, admin.crear);
router.get("/productos/:id", admin.verProducto);
router.get("/productos/:id/editar", admin.editar);
router.put("/productos/:id", subirImagenes, productoValidator, admin.actualizar);
router.delete("/productos/:id", admin.eliminar);
router.patch("/productos/:id/stock", admin.ajustarStock);
router.post("/colores", admin.crearColor);

// ── Categorías y subcategorías (filtros de cada sección) ───
router.get("/categorias", categorias.ver);
router.post("/categorias", categorias.crearCategoria);
router.patch("/categorias/:id", categorias.renombrarCategoria);
router.patch("/categorias/:id/mover", categorias.moverCategoria);
router.delete("/categorias/:id", categorias.borrarCategoria);
router.post("/categorias/:id/subcategorias", categorias.crearSubcategoria);
router.patch("/subcategorias/:id", categorias.renombrarSubcategoria);
router.delete("/subcategorias/:id", categorias.borrarSubcategoria);

// ── Catas: crear, editar y borrar (cada una con su entrada) ──
const catas = require("../controllers/catasAdminController");
router.get("/catas", catas.listar);
router.get("/catas/nueva", catas.nueva);
router.post("/catas", subirImagenes, catas.crear);
router.get("/catas/:id/editar", catas.editar);
router.put("/catas/:id", subirImagenes, catas.actualizar);
router.delete("/catas/:id", catas.eliminar);
router.get("/catas/:id/reservas", catas.reservas);
router.patch("/reservas-catas/:id", catas.cambiarEstadoReserva);

// ── Club Wines: suscriptos ─────────────────────────────────
const clubController = require("../controllers/clubController");
router.get("/club", clubController.verAdmin);
router.patch("/club/:id", clubController.cambiarEstado);
router.post("/club/:id/renovar", clubController.renovar);

// ── Ruta del Vino de Altura: novedades y actividades ──────
const rutaController = require("../controllers/rutaController");
router.get("/ruta", rutaController.listar);
router.get("/ruta/nueva", rutaController.nueva);
router.post("/ruta", subirImagenes, rutaController.crear);
router.get("/ruta/:id/editar", rutaController.editar);
router.put("/ruta/:id", subirImagenes, rutaController.actualizar);
router.delete("/ruta/:id", rutaController.eliminar);

// ── Botón de arrepentimiento ───────────────────────────────
router.get("/arrepentimientos", arrepentimientos.ver);
router.patch("/arrepentimientos/:id", arrepentimientos.cambiarEstado);

// ── Pedidos ────────────────────────────────────────────────
router.get("/pedidos", admin.pedidos);
router.get("/pedidos/local/productos", admin.ventaLocalBuscar);
router.post("/pedidos/local", admin.ventaLocal);
router.patch("/pedidos/:numero/estado", admin.cambiarEstado);
router.get("/pedidos/:numero/comprobante", admin.comprobante);
router.get("/pedidos/:numero/comprobante-pago", admin.comprobantePago);

// ── Página de inicio (solo superadmin: textos, fotos y secciones visibles) ──
router.get("/inicio", soloSuperAdmin, inicio.ver);
router.put("/inicio", soloSuperAdmin, subirImagenesInicio, inicio.guardar);
router.post("/inicio/vista-previa", soloSuperAdmin, soloCampos, inicio.vistaPrevia);
router.delete("/inicio", soloSuperAdmin, inicio.restablecer);

// ── Notificaciones (las usa el panel y la tienda cuando entra un admin) ──
router.get("/notificaciones", notificaciones.listar);
router.post("/notificaciones/leidas", notificaciones.marcarLeidas);
router.get("/notificaciones/stream", notificaciones.stream);

module.exports = router;

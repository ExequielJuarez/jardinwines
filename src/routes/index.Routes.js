const express = require("express");
const router = express.Router();

const productoService = require("../services/productoService");
const inicioService = require("../services/inicioService");
const categoriaService = require("../services/categoriaService");
const carritoController = require("../controllers/carritoController");
const checkoutController = require("../controllers/checkoutController");
const checkoutValidator = require("../validations/checkoutValidator");
const usuarioController = require("../controllers/usuarioController");
const loginValidator = require("../validations/loginValidator");
const registroValidator = require("../validations/registroValidator");
const soloInvitados = require("../middlewares/soloInvitados");
const favoritosController = require("../controllers/favoritosController");
const pagosController = require("../controllers/pagosController");
const cuentaController = require("../controllers/cuentaController");
const soloLogueados = require("../middlewares/soloLogueados");
const limitarIntentos = require("../middlewares/limitarIntentos");
// Freno por IP contra la fuerza bruta (además del freno por sesión del login)
const frenoLogin = limitarIntentos({ nombre: "login", max: 15, ventanaMs: 15 * 60 * 1000 });
const frenoCodigos = limitarIntentos({ nombre: "codigos", max: 12, ventanaMs: 15 * 60 * 1000 });
const frenoFormularios = limitarIntentos({ nombre: "formularios", max: 20, ventanaMs: 60 * 60 * 1000 });
const legal = require("../controllers/legalController");
const perfilValidator = require("../validations/perfilValidator");
const claveValidator = require("../validations/claveValidator");

// Las entradas de las catas son productos de la categoría "Catas": tienen su propia página (/catas)
const cataService = require("../services/cataService");
const noEsCata = (p) => p.categoriaSlug !== "catas";
// Promos: marcadas como "Promo" en el panel o con descuento; primero las de más descuento
const esPromo = (p) => p.promo || p.descuento > 0;
const ordenPromo = (a, b) => (b.descuento || 0) - (a.descuento || 0) || b.id - a.id;

// ── INICIO ─────────────────────────────────────────────────
// Portada: boxes de regalo, promos (carrusel), próximas catas y el Club Wines
router.get("/", async (req, res) => {
  const [todos, menu] = await Promise.all([productoService.listar(), categoriaService.menu()]);
  const catalogo = todos.filter(noEsCata);
  const conStock = catalogo.filter((p) => p.stock > 0);
  const conFoto = conStock.filter((p) => p.imagen);
  const esBox = (p) => /box|regalo/i.test(p.categoriaSlug || "");
  // Promos: las que el admin marcó como "Promo" y las que tienen descuento (con stock)
  const promos = conStock.filter(esPromo).sort(ordenPromo).slice(0, 12);
  const boxes = conStock.filter(esBox).slice(0, 4);
  // Vinos tintos (con stock y foto): los más nuevos primero
  const masNuevo = (a, b) => new Date(b.creadoEn || 0) - new Date(a.creadoEn || 0) || b.id - a.id;
  const tintos = conFoto.filter((p) => p.categoriaSlug === "vinos-tintos").sort(masNuevo).slice(0, 12);
  // Ingresos: solo los que el admin marcó como "Ingreso" (si no hay ninguno, la sección no sale)
  const ingresos = conFoto.filter((p) => p.ingreso).sort(masNuevo).slice(0, 12);
  // Catas: las 3 creadas más recientemente (de las que todavía no pasaron), ordenadas por fecha
  const catas = (await cataService.listar({ soloProximas: true }))
    .sort((a, b) => b.id - a.id)
    .slice(0, 3)
    .sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)) || a.hora.localeCompare(b.hora));
  res.render("inicio", {
    titulo: "Vinoteca en Tucumán",
    estilo: ["inicio-jw", "club", "catas"],
    club: require("../data/club"),
    navActivo: "inicio",
    promos,
    tintos,
    ingresos,
    boxes,
    catas,
    total: catalogo.length,
  });
});

// ── LISTADOS DE PRODUCTOS ──────────────────────────────────
// Cada categoría del menú tiene su página con sus propios filtros
// (subcategorías, colores y precio): /categoria/remeras?sub=oversize
// El buscador muestra resultados de todas: /buscar?q=bermuda

// Arma la lista de colores con cuántos productos tiene cada uno (solo los que hay)
async function coloresDe(productos) {
  const colores = await productoService.colores();
  return colores
    .map((c) => ({ ...c, cantidad: productos.filter((p) => p.colores.some((x) => x.valor === c.valor)).length }))
    .filter((c) => c.cantidad > 0);
}

// ── CATAS: tarjetas con fecha, sommelier y bodegas (se cargan en Panel → Catas) ──
const catasController = require("../controllers/catasController");
router.get("/catas", catasController.ver);
router.post("/catas/:id/reservar", frenoFormularios, catasController.reservar);
router.get("/categoria/catas", (req, res) => res.redirect(301, "/catas"));
// Categorías renombradas: los enlaces viejos siguen andando
router.get("/categoria/ron-y-cachaca", (req, res) => res.redirect(301, "/categoria/ron"));
router.get("/categoria/fernet-y-amargos", (req, res) => res.redirect(301, "/categoria/fernet"));

router.get("/categoria/:slug", async (req, res, next) => {
  const categoria = await categoriaService.porSlug(req.params.slug);
  if (!categoria) return next(); // → página no encontrada

  const productos = await productoService.listar({ categoriaId: categoria.id });
  const subElegida = categoria.subcategorias.find((s) => s.slug === req.query.sub) || null;

  res.render("catalogo", {
    titulo: categoria.nombre,
    estilo: "catalogo",
    navActivo: categoria.slug,
    modo: "categoria",
    busqueda: "",
    categoria,
    productos,
    colores: await coloresDe(productos),
    // Filtro propio de la sección: sus subcategorías (solo las que tienen productos)
    grupo: {
      titulo: "Tipo",
      campo: "sub",
      opciones: categoria.subcategorias
        .map((s) => ({
          valor: s.slug,
          nombre: s.nombre,
          cantidad: productos.filter((p) => p.subcategoriaId === s.id).length,
          marcado: subElegida?.id === s.id,
        }))
        .filter((o) => o.cantidad > 0),
    },
    subElegida,
  });
});

router.get("/buscar", async (req, res) => {
  const busqueda = String(req.query.q || "").trim().slice(0, 60);
  if (!busqueda) return res.redirect("/");

  const [encontrados, menu] = await Promise.all([productoService.listar({ q: busqueda }), categoriaService.menu()]);
  const productos = encontrados.filter(noEsCata);
  res.render("catalogo", {
    titulo: `Resultados para “${busqueda}”`,
    estilo: "catalogo",
    navActivo: "",
    modo: "busqueda",
    busqueda,
    categoria: null,
    productos,
    colores: await coloresDe(productos),
    grupo: {
      titulo: "Categoría",
      campo: "categoria",
      opciones: menu
        .map((c) => ({ valor: c.nombre, nombre: c.nombre, cantidad: productos.filter((p) => p.categoria === c.nombre).length }))
        .filter((o) => o.cantidad > 0),
    },
    subElegida: null,
  });
});

// Todos los productos juntos, con filtro por categoría
router.get("/insumos", (req, res) => res.redirect(301, "/productos"));
router.get("/productos", async (req, res) => {
  const [todos, menu] = await Promise.all([productoService.listar(), categoriaService.menu()]);
  // Primero los vinos (orden de las categorías del menú) y, dentro de cada una, lo más nuevo
  const productos = todos.filter(noEsCata).sort((a, b) => a.categoriaOrden - b.categoriaOrden || b.id - a.id);
  res.render("catalogo", {
    titulo: "Todos los productos",
    estilo: "catalogo",
    navActivo: "productos",
    modo: "categoria",
    busqueda: "",
    categoria: { nombre: "Todos los productos" },
    productos,
    colores: await coloresDe(productos),
    grupo: {
      titulo: "Categoría",
      campo: "categoria",
      opciones: menu
        .map((c) => ({ valor: c.nombre, nombre: c.nombre, cantidad: productos.filter((p) => p.categoria === c.nombre).length }))
        .filter((o) => o.cantidad > 0),
    },
    subElegida: null,
  });
});

// ── RUTA DEL VINO DE ALTURA: novedades y actividades (se publican en Panel → Ruta del Vino) ──
const rutaController = require("../controllers/rutaController");
router.get("/ruta-del-vino", rutaController.ver);
router.get("/ruta-del-vino/:slug", rutaController.verUna);

// ── PROMOS: productos marcados como "Promo" en el panel o con descuento ──
router.get("/promos", async (req, res) => {
  const [todos, menu] = await Promise.all([productoService.listar(), categoriaService.menu()]);
  const productos = todos.filter((p) => esPromo(p) && noEsCata(p)).sort(ordenPromo);
  res.render("catalogo", {
    titulo: "Promos",
    descripcion: "Promos y descuentos de la semana en Jardín Wines.",
    estilo: "catalogo",
    navActivo: "promos",
    modo: "categoria",
    busqueda: "",
    categoria: { nombre: "Promos", slug: "promos" },
    sinAvisoCaja: true,
    bajada: "Las promos y descuentos de la semana. Aprovechalas mientras haya stock.",
    productos,
    colores: await coloresDe(productos),
    grupo: {
      titulo: "Categoría",
      campo: "categoria",
      opciones: menu
        .map((c) => ({ valor: c.nombre, nombre: c.nombre, cantidad: productos.filter((p) => p.categoria === c.nombre).length }))
        .filter((o) => o.cantidad > 0),
    },
  });
});

// ── PARTIDAS LIMITADAS: vinos marcados como "partida limitada" en el panel ──
router.get("/partidas-limitadas", async (req, res) => {
  const [todos, menu] = await Promise.all([productoService.listar(), categoriaService.menu()]);
  const productos = todos.filter((p) => p.limitada && noEsCata(p));
  res.render("catalogo", {
    titulo: "Partidas limitadas",
    descripcion: "Vinos de producción chica y pocas botellas: cuando se terminan, no vuelven.",
    estilo: "catalogo",
    navActivo: "limitadas",
    modo: "categoria",
    busqueda: "",
    categoria: { nombre: "Partidas limitadas", slug: "partidas-limitadas" },
    sinAvisoCaja: true, // sin el aviso de "precio por caja"
    bajada: "Vinos de producción chica, con pocas botellas en el mundo. Cuando se terminan, no vuelven.",
    productos,
    colores: await coloresDe(productos),
    grupo: {
      titulo: "Categoría",
      campo: "categoria",
      opciones: menu
        .map((c) => ({ valor: c.nombre, nombre: c.nombre, cantidad: productos.filter((p) => p.categoria === c.nombre).length }))
        .filter((o) => o.cantidad > 0),
    },
    subElegida: null,
  });
});

// Esta versión no tiene turnos: si alguien entra a /turno vuelve al inicio
router.get("/turno", (req, res) => res.redirect(301, "/"));

// Direcciones viejas (/catalogo, /catalogo?q=…, /catalogo?categoria=Remeras)
router.get("/catalogo", async (req, res) => {
  const q = String(req.query.q || "").trim();
  if (q) return res.redirect(301, `/buscar?q=${encodeURIComponent(q)}`);
  const menu = await categoriaService.menu();
  const pedida = menu.find((c) => c.nombre === req.query.categoria);
  res.redirect(pedida ? 301 : 302, pedida?.url || "/productos");
});

// Sugerencias mientras se escribe en el buscador (JSON)
router.get("/buscar/sugerencias", async (req, res) => {
  const q = String(req.query.q || "").trim().slice(0, 60);
  if (q.length < 2) return res.json({ ok: true, total: 0, productos: [] });

  const encontrados = (await productoService.listar({ q })).filter(noEsCata);
  res.json({
    ok: true,
    total: encontrados.length,
    productos: encontrados.slice(0, 6).map((p) => ({
      id: p.id,
      nombre: p.nombre,
      categoria: p.categoria,
      precio: p.precioFinal,
      imagen: p.imagen,
      sinStock: p.stock <= 0,
    })),
  });
});

// ── DETALLE DE PRODUCTO ────────────────────────────────────
router.get("/producto/:id", async (req, res) => {
  const producto = await productoService.obtener(req.params.id);
  if (!producto) return res.redirect("/catalogo");
  // La entrada de una cata se ve en la página de catas (ahí no se muestran los cupos)
  if (producto.categoriaSlug === "catas") return res.redirect("/catas");

  const [colores, relacionados] = await Promise.all([
    productoService.colores(),
    productoService.relacionados(producto.id),
  ]);
  res.render("producto", {
    titulo: producto.nombre,
    estilo: "producto",
    navActivo: producto.categoriaSlug,
    producto,
    colores,
    relacionados,
  });
});

// ── CARRITO ────────────────────────────────────────────────
router.get("/carrito", carritoController.ver);
router.post("/carrito/agregar", carritoController.agregar);
router.patch("/carrito/item/:clave", carritoController.actualizar);
router.delete("/carrito/item/:clave", carritoController.quitar);
router.delete("/carrito", carritoController.vaciar);
router.post("/carrito/cupon", carritoController.cupon);
router.delete("/carrito/cupon", carritoController.quitarCupon);
router.post("/carrito/medio-pago", carritoController.medioPago);
router.post("/carrito/envio", carritoController.envio);
router.post("/carrito/entrega", carritoController.entrega);

// ── FAVORITOS ──────────────────────────────────────────────
router.get("/favoritos", favoritosController.ver);
router.post("/favoritos/:id", favoritosController.alternar);
router.delete("/favoritos", favoritosController.vaciar);

// ── CHECKOUT (con o sin cuenta) ────────────────────────────
router.get("/checkout/datos", checkoutController.ver);
router.post("/checkout/datos", checkoutValidator, checkoutController.guardar);
router.get("/checkout/pago", checkoutController.verPago);
router.post("/checkout/confirmar", frenoFormularios, require("../middlewares/subirComprobante"), checkoutController.confirmar);

// ── PAGOS (Mercado Pago) Y DETALLE DE UN PEDIDO ────────────
router.get("/pedido/:numero", pagosController.detalle);
router.post("/pedido/:numero/pagar", pagosController.pagar);
router.post("/pedido/:numero/cancelar", pagosController.cancelar);
router.get("/pagos/retorno", pagosController.retorno);
router.post("/pagos/webhook", pagosController.webhook);
router.get("/pagos/demo/:numero", pagosController.verDemo);
router.post("/pagos/demo/:numero", pagosController.confirmarDemo);

// ── MI CUENTA ──────────────────────────────────────────────
router.get("/mi-cuenta", soloLogueados, (req, res) => res.redirect("/mi-cuenta/pedidos"));
router.get("/mi-cuenta/pedidos", soloLogueados, cuentaController.pedidos);
router.get("/mi-cuenta/datos", soloLogueados, cuentaController.verDatos);
router.post("/mi-cuenta/datos", soloLogueados, perfilValidator, cuentaController.guardarDatos);
router.post("/mi-cuenta/clave", frenoLogin, soloLogueados, claveValidator, cuentaController.cambiarClave);

// ── LEGALES ────────────────────────────────────────────────
router.get("/terminos", legal.pagina("terminos"));
router.get("/privacidad", legal.pagina("privacidad"));
router.get("/cookies", legal.pagina("cookies"));
router.get("/cambios-y-devoluciones", legal.pagina("cambios"));
// Club Wines: beneficios y formulario de suscripción (sin pago por ahora)
const clubController = require("../controllers/clubController");
router.get("/club", clubController.ver);
router.post("/club", frenoFormularios, clubController.suscribir);

// Botón de arrepentimiento (Res. 424/2020): sin necesidad de iniciar sesión
router.get("/arrepentimiento", legal.verArrepentimiento);
router.post("/arrepentimiento", frenoFormularios, legal.enviarArrepentimiento);

// ── ACCESO AL PANEL ────────────────────────────────────────
// Los clientes no tienen cuenta: compran como invitados. El único login es el del panel,
// en una dirección que no aparece en ningún lado. Solo responde a la ruta exacta, en minúsculas:
// "/Sesion/Admin", "/sesion/admin/" o "/secion/admin" dan "página no encontrada" (no se corrige solo).
// Registro, login con código por email y con Google quedan desactivados.
const { RUTA_LOGIN } = require("../helpers/sesion");
const rutaExacta = (req, res, next) => (req.originalUrl.split("?")[0] === RUTA_LOGIN ? next() : next("route"));
router.get(RUTA_LOGIN, rutaExacta, soloInvitados, usuarioController.verLogin);
router.post(RUTA_LOGIN, rutaExacta, frenoLogin, soloInvitados, loginValidator, usuarioController.login);
router.post("/logout", usuarioController.logout);

module.exports = router;

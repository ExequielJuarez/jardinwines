// Catas: cada cata = una fila en "catas" (fecha, hora, sommelier, bodegas)
// + su entrada, un producto de la categoría "Catas" (título, descripción, precio, foto
// y cupos como stock). Las reservas (cata_reservas) descuentan los cupos.
const db = require("../model/database/models");
const productoService = require("./productoService");

const CATEGORIA = "Catas";

const hoy = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });

// Une la cata con los datos de su producto en un objeto plano para las vistas
function armar(cata, producto) {
  if (!producto) return null;
  return {
    id: cata.id,
    productoId: producto.id,
    titulo: producto.nombre,
    descripcion: producto.crudo.resumen || "",
    precio: Number(producto.precio),
    cupos: producto.stock, // lugares libres (no se muestra al público)
    cuposTotal: cata.cupos || producto.stock, // límite que cargó el admin
    agotada: producto.stock <= 0,
    imagen: producto.imagen,
    imagenes: producto.imagenes,
    fecha: cata.fecha,
    hora: cata.hora,
    sommelier: cata.sommelier || "",
    bodegas: cata.bodegas || "",
    pasada: cata.fecha < hoy(),
  };
}

async function listar({ soloProximas = false } = {}) {
  const filas = await db.Cata.findAll({ order: [["fecha", "ASC"], ["hora", "ASC"]] });
  const productos = await productoService.porIds(filas.map((c) => c.productoId));
  const porId = new Map(productos.map((p) => [p.id, p]));
  const lista = filas.map((c) => armar(c, porId.get(c.productoId))).filter(Boolean);
  return soloProximas ? lista.filter((c) => !c.pasada) : lista;
}

async function obtener(id) {
  const cata = await db.Cata.findByPk(id);
  if (!cata) return null;
  return armar(cata, await productoService.obtener(cata.productoId));
}

// Datos del producto (la entrada) a partir del formulario de la cata
async function datosProducto(d) {
  const colores = await productoService.colores();
  return {
    nombre: d.titulo,
    categoria: CATEGORIA,
    colores: colores.length ? [colores[0].valor] : [],
    precio: d.precio,
    precioMayor: d.precio,
    costo: 0,
    stock: d.cupos,
    etiqueta: "Cupos limitados",
    resumen: d.descripcion,
    descripcion: d.descripcion,
  };
}

const datosCata = (d) => ({ fecha: d.fecha, hora: d.hora, sommelier: d.sommelier || null, bodegas: d.bodegas || null, cupos: d.cupos });

// Lugares confirmados de una cata
async function reservados(cataId, t) {
  const n = await db.CataReserva.sum("lugares", { where: { cataId, estado: "confirmada" }, transaction: t });
  return Number(n) || 0;
}

// imagenes: { nuevas, quitar, principal } como en el formulario de productos
async function crear(d, imagenes) {
  const producto = await productoService.crear(await datosProducto(d), imagenes);
  const cata = await db.Cata.create({ productoId: producto.id, ...datosCata(d) });
  return obtener(cata.id);
}

// Devuelve { cata, rutasBorradas }
async function actualizar(id, d, imagenes) {
  const cata = await db.Cata.findByPk(id);
  if (!cata) return null;
  // d.cupos es el límite total: los libres son el límite menos lo ya reservado
  const libres = Math.max(0, d.cupos - (await reservados(cata.id)));
  const { rutasBorradas } = await productoService.actualizar(cata.productoId, await datosProducto({ ...d, cupos: libres }), imagenes);
  await cata.update(datosCata(d));
  return { cata: await obtener(id), rutasBorradas };
}

// Borra la cata y su entrada. Devuelve la cata borrada (con sus fotos) o null
async function eliminar(id) {
  const cata = await obtener(id);
  if (!cata) return null;
  await productoService.eliminar(cata.productoId); // la fila de "catas" se borra en cascada
  return cata;
}

// ── Reservas (formulario "Reservar mi lugar") ────────────────
// Reserva lugares en una cata: descuenta los cupos en la misma transacción,
// así dos personas no pueden quedarse con el último lugar.
// Devuelve { reserva, cata } o { error: "agotada" | "sinLugar" | "pasada" | "noExiste", quedan }
async function reservar(cataId, { nombre, apellido, dni, whatsapp, lugares }) {
  return db.sequelize.transaction(async (t) => {
    const cata = await db.Cata.findByPk(cataId, { transaction: t });
    if (!cata) return { error: "noExiste" };
    if (cata.fecha < hoy()) return { error: "pasada" };
    const producto = await db.Producto.findByPk(cata.productoId, { transaction: t, lock: t.LOCK.UPDATE });
    if (!producto || producto.stock <= 0) return { error: "agotada" };
    if (producto.stock < lugares) return { error: "sinLugar", quedan: producto.stock };
    await producto.update({ stock: producto.stock - lugares }, { transaction: t });
    const reserva = await db.CataReserva.create({ cataId: cata.id, nombre, apellido, dni, whatsapp, lugares }, { transaction: t });
    return { reserva: reserva.get({ plain: true }) };
  }).then(async (r) => (r.reserva ? { ...r, cata: await obtener(cataId) } : r));
}

const planoReserva = (r) => {
  const x = r.get({ plain: true });
  return { id: x.id, nombre: x.nombre, apellido: x.apellido, dni: x.dni, whatsapp: x.whatsapp, lugares: x.lugares, estado: x.estado, fecha: x.creado_en || x.creadoEn };
};

// Reservas de una cata para el panel (las más nuevas primero) y los totales confirmados
async function reservas(cataId) {
  const cata = await obtener(cataId);
  if (!cata) return null;
  const filas = await db.CataReserva.findAll({ where: { cataId: cata.id }, order: [["id", "DESC"]] });
  const lista = filas.map(planoReserva);
  const confirmadas = lista.filter((r) => r.estado === "confirmada");
  return { cata, lista, totales: { reservas: confirmadas.length, lugares: confirmadas.reduce((a, r) => a + r.lugares, 0) } };
}

// Lugares reservados (confirmados) por cata: { [cataId]: n }
async function lugaresReservados() {
  const filas = await db.CataReserva.findAll({
    attributes: ["cataId", [db.sequelize.fn("SUM", db.sequelize.col("lugares")), "lugares"]],
    where: { estado: "confirmada" },
    group: ["cataId"],
    raw: true,
  });
  return Object.fromEntries(filas.map((f) => [f.cataId, Number(f.lugares)]));
}

// Cancelar / volver a confirmar una reserva: devuelve o vuelve a tomar los lugares
async function cambiarEstadoReserva(id, estado) {
  if (!["confirmada", "cancelada"].includes(estado)) return { error: "estado" };
  return db.sequelize.transaction(async (t) => {
    const r = await db.CataReserva.findByPk(id, { transaction: t, lock: t.LOCK.UPDATE });
    if (!r) return { error: "noExiste" };
    if (r.estado === estado) return { reserva: planoReserva(r) };
    const cata = await db.Cata.findByPk(r.cataId, { transaction: t });
    const producto = await db.Producto.findByPk(cata.productoId, { transaction: t, lock: t.LOCK.UPDATE });
    if (estado === "confirmada" && producto.stock < r.lugares) return { error: "sinLugar", reserva: planoReserva(r) };
    await producto.update({ stock: producto.stock + (estado === "cancelada" ? r.lugares : -r.lugares) }, { transaction: t });
    await r.update({ estado }, { transaction: t });
    return { reserva: planoReserva(r) };
  });
}

module.exports = { CATEGORIA, listar, obtener, crear, actualizar, eliminar, reservar, reservas, lugaresReservados, cambiarEstadoReserva, hoy };

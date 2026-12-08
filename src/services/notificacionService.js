// Notificaciones para los administradores.
// Se guardan en la tabla notificaciones y además se emiten en vivo
// (evento "nueva") para los admins conectados por Server-Sent Events.

const { EventEmitter } = require("events");
const db = require("../model/database/models");
const { STOCK_BAJO } = require("./productoService");

const eventos = new EventEmitter();
eventos.setMaxListeners(100); // un oyente por pestaña de admin abierta

const pesos = (n) => "$" + Number(n).toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// A qué sección del panel corresponde cada tipo (para el numerito del menú)
const SECCION = { pedido: "pedidos", stock: "productos", reserva: "catas", club: "club", arrepentimiento: "arrepentimientos" };
const TIPOS_DE = Object.entries(SECCION).reduce((acc, [tipo, sec]) => ({ ...acc, [sec]: [...(acc[sec] || []), tipo] }), {});

function plano(n) {
  const x = n.get ? n.get({ plain: true }) : n;
  return {
    id: x.id,
    tipo: x.tipo,
    seccion: SECCION[x.tipo] || "",
    titulo: x.titulo,
    mensaje: x.mensaje,
    url: x.url,
    leida: Boolean(x.leida),
    fecha: x.creado_en,
  };
}

async function crear(datos) {
  const notificacion = plano(await db.Notificacion.create(datos));
  eventos.emit("nueva", notificacion);
  return notificacion;
}

// Después de una compra: aviso del pedido + aviso por cada producto que quedó con poco stock
async function nuevoPedido(pedido) {
  const unidades = pedido.items.reduce((acc, i) => acc + i.cantidad, 0);
  await crear({
    tipo: "pedido",
    titulo: `Nueva compra #${pedido.numero}`,
    mensaje: `${pedido.cliente} · ${pesos(pedido.total)} · ${unidades} ${unidades === 1 ? "unidad" : "unidades"} · ${
      pedido.medioPago === "transferencia" ? "espera transferencia" : "pagando con tarjeta"
    }`,
    url: `/admin/pedidos?q=${pedido.numero}`,
    pedidoId: pedido.numero,
  });

  const ids = [...new Set(pedido.items.map((i) => i.productoId).filter(Boolean))];
  const productos = await db.Producto.findAll({ where: { id: ids }, attributes: ["id", "nombre", "stock"], raw: true });
  for (const p of productos.filter((x) => x.stock <= STOCK_BAJO)) {
    await crear({
      tipo: "stock",
      titulo: p.stock === 0 ? "Producto sin stock" : "Stock bajo",
      mensaje: `${p.nombre} · ${p.stock === 0 ? "se agotó" : `quedan ${p.stock}`}`,
      url: `/admin/productos/${p.id}`,
      productoId: p.id,
    });
  }
}

// Cuando Mercado Pago confirma el cobro de un pedido
async function pagoAprobado(pedido) {
  await crear({
    tipo: "pedido",
    titulo: `Pago aprobado #${pedido.numero}`,
    mensaje: `${pedido.cliente} · ${pesos(pedido.total)}${pedido.pagoDetalle ? ` · ${pedido.pagoDetalle}` : ""}`,
    url: `/admin/pedidos?q=${pedido.numero}`,
    pedidoId: pedido.numero,
  });
}

// Alguien reservó lugar en una cata
async function nuevaReserva(reserva, cata) {
  await crear({
    tipo: "reserva",
    titulo: `Nueva reserva · ${cata.titulo}`,
    mensaje: `${reserva.nombre} ${reserva.apellido} · ${reserva.lugares} ${reserva.lugares === 1 ? "lugar" : "lugares"} · WhatsApp ${reserva.whatsapp}`,
    url: `/admin/catas/${cata.id}/reservas`,
  });
  if (cata.cupos <= 0) {
    await crear({ tipo: "reserva", titulo: "Cata agotada", mensaje: `${cata.titulo} se quedó sin cupos`, url: `/admin/catas/${cata.id}/reservas` });
  }
}

// Alguien se anotó en el Club Wines
async function nuevoSocio(s) {
  await crear({
    tipo: "club",
    titulo: "Nuevo socio del Club Wines",
    mensaje: `${s.nombre} · ${s.plan ? s.plan.texto : "sin plan"}`,
    url: "/admin/club?estado=pendiente",
  });
}

// Sin leer por sección del panel: { pedidos: 1, catas: 2, club: 1, ... }
async function porSeccion() {
  const filas = await db.Notificacion.findAll({
    attributes: ["tipo", [db.sequelize.fn("COUNT", db.sequelize.col("id")), "n"]],
    where: { leida: false },
    group: ["tipo"],
    raw: true,
  });
  const r = {};
  filas.forEach((f) => {
    const sec = SECCION[f.tipo];
    if (sec) r[sec] = (r[sec] || 0) + Number(f.n);
  });
  return r;
}

// Al entrar a una sección del panel se dan por vistas sus notificaciones
async function marcarSeccionLeida(seccion) {
  const tipos = TIPOS_DE[seccion];
  if (!tipos) return;
  const [cambiadas] = await db.Notificacion.update({ leida: true }, { where: { tipo: tipos, leida: false } });
  if (cambiadas) eventos.emit("leidas", { noLeidas: await noLeidas(), secciones: await porSeccion() });
}

async function listar(limite = 15) {
  const [filas, noLeidas, secciones] = await Promise.all([
    db.Notificacion.findAll({ order: [["creado_en", "DESC"], ["id", "DESC"]], limit: limite }),
    db.Notificacion.count({ where: { leida: false } }),
    porSeccion(),
  ]);
  return { notificaciones: filas.map(plano), noLeidas, secciones };
}

async function noLeidas() {
  return db.Notificacion.count({ where: { leida: false } });
}

// Sin id marca todas
async function marcarLeidas(id = null) {
  await db.Notificacion.update({ leida: true }, { where: id ? { id } : { leida: false } });
  const cantidad = await noLeidas();
  eventos.emit("leidas", { noLeidas: cantidad, secciones: await porSeccion() });
  return cantidad;
}

// Avisa sin cortar lo que estaba haciendo el cliente si algo falla al notificar
const sinFrenar = (fn) => async (...args) => {
  try { await fn(...args); } catch (e) { console.error("No se pudo crear la notificación:", e.message); }
};

module.exports = {
  eventos,
  SECCION,
  crear,
  nuevoPedido,
  pagoAprobado,
  nuevaReserva: sinFrenar(nuevaReserva),
  nuevoSocio: sinFrenar(nuevoSocio),
  listar,
  noLeidas,
  marcarLeidas,
  porSeccion,
  marcarSeccionLeida,
};

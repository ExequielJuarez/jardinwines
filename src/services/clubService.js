// Club Wines: suscripciones (tabla club_suscripciones).
// Por ahora no hay pago: cada suscripción entra como "pendiente" y el admin la gestiona.
const { Op } = require("sequelize");
const db = require("../model/database/models");

const ESTADOS = ["pendiente", "activa", "baja"];

const plano = (s) => {
  const x = s.get({ plain: true });
  return { id: x.id, nombre: x.nombre, apellido: x.apellido, dni: x.dni, direccion: x.direccion, estado: x.estado, fecha: x.creado_en || x.creadoEn };
};

// Devuelve { suscripcion } o { yaExiste: true } si ese DNI ya está en el club
async function suscribir({ nombre, apellido, dni, direccion, usuarioId = null }) {
  const existente = await db.ClubSuscripcion.findOne({ where: { dni } });
  if (existente && existente.estado !== "baja") return { yaExiste: true };
  if (existente) {
    // Se había dado de baja: vuelve con los datos nuevos
    await existente.update({ nombre, apellido, direccion, usuarioId, estado: "pendiente" });
    return { suscripcion: plano(existente) };
  }
  const nueva = await db.ClubSuscripcion.create({ nombre, apellido, dni, direccion, usuarioId });
  return { suscripcion: plano(nueva) };
}

// Lista para el panel. filtro: "", "pendiente", "activa" o "baja"; q busca por nombre, apellido o DNI
async function listar({ estado = "", q = "" } = {}) {
  const where = {};
  if (ESTADOS.includes(estado)) where.estado = estado;
  const texto = String(q).trim();
  if (texto) {
    where[Op.or] = ["nombre", "apellido", "dni", "direccion"].map((campo) => ({ [campo]: { [Op.like]: `%${texto}%` } }));
  }
  const filas = await db.ClubSuscripcion.findAll({ where, order: [["id", "DESC"]] });
  return filas.map(plano);
}

async function conteo() {
  const filas = await db.ClubSuscripcion.findAll({
    attributes: ["estado", [db.sequelize.fn("COUNT", db.sequelize.col("id")), "cantidad"]],
    group: ["estado"],
    raw: true,
  });
  const c = { pendiente: 0, activa: 0, baja: 0 };
  filas.forEach((f) => (c[f.estado] = Number(f.cantidad)));
  return { ...c, total: c.pendiente + c.activa + c.baja };
}

async function cambiarEstado(id, estado) {
  if (!ESTADOS.includes(estado)) return null;
  const s = await db.ClubSuscripcion.findByPk(id);
  if (!s) return null;
  await s.update({ estado });
  return plano(s);
}

module.exports = { ESTADOS, suscribir, listar, conteo, cambiarEstado };

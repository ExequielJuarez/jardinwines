// Club Wines: suscripciones (tabla club_suscripciones).
// Por ahora no hay pago online: cada suscripción entra como "pendiente" y el admin la gestiona.
// La suscripción dura UN MES: al activarla vence en un mes, y con "Renovar" se suma otro mes.
const { Op } = require("sequelize");
const db = require("../model/database/models");
const club = require("../data/club");

const ESTADOS = ["pendiente", "activa", "baja"];
const AVISAR_DIAS = 5; // "Para renovar": vencidas o que vencen dentro de estos días

// Fechas como "AAAA-MM-DD" en hora local (sin líos de zona horaria)
const hoy = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
// Suma meses respetando fin de mes (31/01 + 1 mes = 28/02)
function sumarMeses(fecha, meses = 1) {
  const [a, m, d] = String(fecha).slice(0, 10).split("-").map(Number);
  const ultimo = new Date(a, m - 1 + meses + 1, 0).getDate();
  const r = new Date(a, m - 1 + meses, Math.min(d, ultimo));
  return `${r.getFullYear()}-${String(r.getMonth() + 1).padStart(2, "0")}-${String(r.getDate()).padStart(2, "0")}`;
}
const diasEntre = (desde, hasta) => Math.round((new Date(hasta + "T12:00:00") - new Date(desde + "T12:00:00")) / 86400000);

const plano = (s) => {
  const x = s.get({ plain: true });
  const venceEn = x.venceEn ? String(x.venceEn).slice(0, 10) : null;
  const dias = venceEn ? diasEntre(hoy(), venceEn) : null; // negativo = ya venció
  const plan = club.planPorCodigo(x.plan);
  const gratuita = Boolean(plan && plan.gratuita);
  return {
    id: x.id,
    nombre: [x.nombre, x.apellido].filter(Boolean).join(" "),
    dni: x.dni || "",
    email: x.email || "",
    celular: x.celular || "",
    direccion: x.direccion,
    horarioEntrega: x.horarioEntrega || "",
    nacimiento: x.nacimiento ? String(x.nacimiento).slice(0, 10) : null,
    instagram: x.instagram || "",
    tiposVino: x.tiposVino || "",
    fichas: x.fichas || "",
    eleccion: club.form.eleccion[x.eleccion] || "",
    experiencia: club.form.experiencia[x.experiencia] || "",
    plan,
    gratuita,
    estado: x.estado,
    fecha: x.creado_en || x.creadoEn,
    venceEn: gratuita ? null : venceEn,
    dias,
    vencida: !gratuita && x.estado === "activa" && dias !== null && dias < 0,
    paraRenovar: !gratuita && x.estado === "activa" && dias !== null && dias <= AVISAR_DIAS,
  };
};

// Devuelve { suscripcion } o { yaExiste: true } si ese mail ya está en el club
async function suscribir(d) {
  const existente = await db.ClubSuscripcion.findOne({ where: { email: d.email } });
  if (existente && existente.estado !== "baja") return { yaExiste: true };
  if (existente) {
    // Se había dado de baja: vuelve con los datos nuevos
    await existente.update({ ...d, apellido: null, estado: "pendiente", venceEn: null });
    return { suscripcion: plano(existente) };
  }
  const nueva = await db.ClubSuscripcion.create(d);
  return { suscripcion: plano(nueva) };
}

const sumarDias = (fecha, n) => {
  const d = new Date(fecha + "T12:00:00");
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
// Activas vencidas o que vencen en los próximos AVISAR_DIAS días
const whereRenovar = () => ({ estado: "activa", plan: { [Op.or]: [{ [Op.ne]: "gratuita" }, { [Op.is]: null }] }, venceEn: { [Op.lte]: sumarDias(hoy(), AVISAR_DIAS) } });

// Lista para el panel. estado: "", "pendiente", "activa", "baja" o "renovar"; q busca por nombre, apellido o DNI
async function listar({ estado = "", q = "", rango } = {}) {
  const where = {};
  const enRango = require("../helpers/rangoFechas").condicion(rango);
  if (enRango) where.creado_en = enRango;
  if (ESTADOS.includes(estado)) where.estado = estado;
  if (estado === "renovar") Object.assign(where, whereRenovar());
  const texto = String(q).trim();
  if (texto) {
    where[Op.or] = ["nombre", "apellido", "dni", "email", "celular", "direccion", "instagram"].map((campo) => ({ [campo]: { [Op.like]: `%${texto}%` } }));
  }
  const orden = estado === "renovar" ? [["venceEn", "ASC"]] : [["id", "DESC"]];
  const filas = await db.ClubSuscripcion.findAll({ where, order: orden });
  return filas.map(plano);
}

async function conteo() {
  const [filas, renovar] = await Promise.all([
    db.ClubSuscripcion.findAll({
      attributes: ["estado", [db.sequelize.fn("COUNT", db.sequelize.col("id")), "cantidad"]],
      group: ["estado"],
      raw: true,
    }),
    db.ClubSuscripcion.count({ where: whereRenovar() }),
  ]);
  const c = { pendiente: 0, activa: 0, baja: 0 };
  filas.forEach((f) => (c[f.estado] = Number(f.cantidad)));
  return { ...c, renovar, total: c.pendiente + c.activa + c.baja };
}

async function cambiarEstado(id, estado) {
  if (!ESTADOS.includes(estado)) return null;
  const s = await db.ClubSuscripcion.findByPk(id);
  if (!s) return null;
  const cambios = { estado };
  // Al activar arranca el mes (si no tenía uno vigente)
  if (estado === "activa" && s.plan !== "gratuita" && (!s.venceEn || String(s.venceEn).slice(0, 10) < hoy())) cambios.venceEn = sumarMeses(hoy());
  await s.update(cambios);
  return plano(s);
}

// Renovar: suma un mes desde el vencimiento (o desde hoy si ya había vencido) y la deja activa
async function renovar(id) {
  const s = await db.ClubSuscripcion.findByPk(id);
  if (!s || s.plan === "gratuita") return null;
  const actual = s.venceEn ? String(s.venceEn).slice(0, 10) : null;
  const desde = actual && actual >= hoy() ? actual : hoy();
  await s.update({ estado: "activa", venceEn: sumarMeses(desde) });
  return plano(s);
}

module.exports = { ESTADOS, AVISAR_DIAS, suscribir, listar, conteo, cambiarEstado, renovar };

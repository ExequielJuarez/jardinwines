// Filtro "desde / hasta" de los listados del panel (Pedidos, Club, Arrepentimientos, Catas).
// Recibe fechas "AAAA-MM-DD" del formulario y arma la condición de Sequelize:
// desde las 00:00 del primer día hasta el final del último (inclusive).
const { Op } = require("sequelize");

const FORMATO = /^\d{4}-\d{2}-\d{2}$/;

function limpiar(valor) {
  const v = String(valor || "").trim();
  if (!FORMATO.test(v)) return "";
  const d = new Date(`${v}T00:00:00`);
  return Number.isNaN(d.getTime()) ? "" : v;
}

// Devuelve { desde, hasta } ya validados (vacíos si no sirven). Si vienen al revés, los da vuelta.
function leer(query = {}) {
  let desde = limpiar(query.desde);
  let hasta = limpiar(query.hasta);
  if (desde && hasta && desde > hasta) [desde, hasta] = [hasta, desde];
  return { desde, hasta };
}

// Condición para un campo de fecha/hora, o null si no hay filtro
function condicion({ desde, hasta } = {}) {
  const c = {};
  if (desde) c[Op.gte] = new Date(`${desde}T00:00:00`);
  if (hasta) {
    const fin = new Date(`${hasta}T00:00:00`);
    fin.setDate(fin.getDate() + 1);
    c[Op.lt] = fin;
  }
  return Object.getOwnPropertySymbols(c).length ? c : null;
}

// Para campos DATEONLY (ej. la fecha de una cata): compara el texto directo
function condicionDia({ desde, hasta } = {}) {
  const c = {};
  if (desde) c[Op.gte] = desde;
  if (hasta) c[Op.lte] = hasta;
  return Object.getOwnPropertySymbols(c).length ? c : null;
}

module.exports = { leer, condicion, condicionDia };

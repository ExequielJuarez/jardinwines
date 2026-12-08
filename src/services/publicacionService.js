// Ruta del Vino de Altura: novedades y actividades (tabla publicaciones).
const { Op } = require("sequelize");
const db = require("../model/database/models");
const slug = require("../helpers/slug");
const texto = require("../helpers/rutaTexto");

const TIPOS = ["novedad", "actividad"];

const hoy = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const DIAS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
// "2027-03-20" → "Sábado 20 de Marzo"
const fechaTexto = (f) => {
  if (!f) return "";
  const d = new Date(`${f}T12:00:00`);
  return `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`;
};

function plano(p) {
  if (!p) return null;
  const x = p.get ? p.get({ plain: true }) : p;
  const fecha = x.fecha ? String(x.fecha).slice(0, 10) : null;
  return {
    id: x.id,
    tipo: x.tipo,
    titulo: x.titulo,
    slug: x.slug,
    resumen: x.resumen || "",
    contenido: x.contenido || "",
    parrafos: (x.contenido || "").split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean),
    imagen: x.imagen || null,
    fecha,
    hora: x.hora ? String(x.hora).slice(0, 5) : "",
    fechaTexto: fechaTexto(fecha),
    lugar: x.lugar || "",
    categoria: x.categoria || "",
    copete: x.copete || "",
    textoFoto: x.textoFoto || "",
    chips: x.chips || "",
    datos: x.datos || "",
    fichaTitulo: x.fichaTitulo || "",
    ficha: x.ficha || "",
    ctaTitulo: x.ctaTitulo || "",
    ctaTexto: x.ctaTexto || "",
    // Ya listos para mostrar
    listaChips: texto.lista(x.chips).map((t) => ({ texto: t, icono: texto.iconoChip(t) })),
    listaDatos: texto.pares(x.datos).slice(0, 2),
    listaFicha: texto.pares(x.ficha),
    bloques: texto.bloques(x.contenido),
    resumenHtml: texto.enLinea(x.resumen || ""),
    copeteHtml: texto.enLinea(x.copete || ""),
    publicada: Boolean(x.publicada),
    pasada: x.tipo === "actividad" && fecha ? fecha < hoy() : false,
    creadoEn: x.creado_en,
    url: `/ruta-del-vino/${x.slug}`,
  };
}

// Slug único a partir del título ("Vendimia 2027" → "vendimia-2027", "vendimia-2027-2"...)
async function slugUnico(titulo, idActual = null) {
  const base = slug(titulo, 120) || "publicacion";
  for (let n = 1; n < 200; n++) {
    const prueba = n === 1 ? base : `${base}-${n}`;
    const existe = await db.Publicacion.findOne({ where: { slug: prueba, ...(idActual ? { id: { [Op.ne]: idActual } } : {}) } });
    if (!existe) return prueba;
  }
  return `${base}-${Date.now()}`;
}

// Panel: todas. Tienda: solo publicadas
async function listar({ soloPublicadas = false } = {}) {
  const filas = await db.Publicacion.findAll({
    where: soloPublicadas ? { publicada: true } : {},
    order: [["creado_en", "DESC"], ["id", "DESC"]],
  });
  return filas.map(plano);
}

// Para la página pública: actividades próximas (por fecha) y novedades (más nuevas primero)
async function paraTienda() {
  const todas = await listar({ soloPublicadas: true });
  const proximas = todas
    .filter((p) => p.tipo === "actividad" && !p.pasada)
    .sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)) || a.hora.localeCompare(b.hora));
  const novedades = todas.filter((p) => p.tipo === "novedad");
  const pasadas = todas.filter((p) => p.tipo === "actividad" && p.pasada);
  return { proximas, novedades, pasadas };
}

const obtener = async (id) => plano(await db.Publicacion.findByPk(id));
const porSlug = async (s) => plano(await db.Publicacion.findOne({ where: { slug: String(s).slice(0, 140), publicada: true } }));

function campos(d) {
  const esActividad = d.tipo === "actividad";
  return {
    tipo: d.tipo,
    titulo: d.titulo,
    resumen: d.resumen || null,
    contenido: d.contenido || null,
    fecha: esActividad ? d.fecha : null,
    hora: esActividad && d.hora ? d.hora : null,
    lugar: esActividad && d.lugar ? d.lugar : null,
    categoria: d.categoria || null,
    copete: d.copete || null,
    textoFoto: d.textoFoto || null,
    chips: d.chips || null,
    datos: d.datos || null,
    fichaTitulo: d.fichaTitulo || null,
    ficha: d.ficha || null,
    ctaTitulo: d.ctaTitulo || null,
    ctaTexto: d.ctaTexto || null,
    publicada: d.publicada,
  };
}

async function crear(d, imagen = null) {
  const p = await db.Publicacion.create({ ...campos(d), slug: await slugUnico(d.titulo), imagen });
  return plano(p);
}

// Devuelve { publicacion, imagenVieja } (la vieja se borra del disco si se cambió o se quitó)
async function actualizar(id, d, { imagen = null, quitarImagen = false } = {}) {
  const p = await db.Publicacion.findByPk(id);
  if (!p) return null;
  const imagenVieja = imagen || quitarImagen ? p.imagen : null;
  const cambios = { ...campos(d) };
  if (p.titulo !== d.titulo) cambios.slug = await slugUnico(d.titulo, p.id);
  if (imagen) cambios.imagen = imagen;
  else if (quitarImagen) cambios.imagen = null;
  await p.update(cambios);
  return { publicacion: plano(p), imagenVieja };
}

async function eliminar(id) {
  const p = await db.Publicacion.findByPk(id);
  if (!p) return null;
  const datos = plano(p);
  await p.destroy();
  return datos;
}

module.exports = { TIPOS, listar, paraTienda, obtener, porSlug, crear, actualizar, eliminar };

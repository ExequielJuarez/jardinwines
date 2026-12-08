// Carga en la base los productos reales con stock (public/img/productos/stock/productos.json).
//   node database/importar/cargar-stock.js            → muestra qué haría (no toca nada)
//   node database/importar/cargar-stock.js --cargar   → borra los productos de prueba y carga los reales
//
// - Crea/actualiza las 24 categorías de categorias.json (Boxes de regalo va abajo de Vinos rosados y Catas al final).
// - Borra los productos de prueba del Instagram (todos menos Boxes de regalo y Catas).
// - Pone los nombres prolijos: "EL ENEMIGO MB" → "El Enemigo Malbec".
// - Los productos con precio 0 no se cargan (la base pide precio mayor a 0): se listan para completarlos a mano.
// Se puede volver a correr: los productos que ya están (mismo nombre y categoría) se actualizan, no se duplican.
require("dotenv").config();
const path = require("path");
const db = require("../../src/model/database/models");

const CARPETA = path.join(__dirname, "../../public/img/productos/stock");
const productos = require(path.join(CARPETA, "productos.json"));
// Categorías del Excel que NO se publican en la web (se saltean con sus productos)
const NO_VAN = ["cajas-y-estuches"];
// Productos del Excel que tampoco se publican
const NO_VAN_PRODUCTOS = ["CHAPA CHICA", "CHAPA MEDIANA", "CHAPA GRANDE"];
const categorias = require(path.join(CARPETA, "categorias.json")).filter((c) => !NO_VAN.includes(c.slug));
const CARGAR = process.argv.includes("--cargar");

// Categorías que no vienen del Excel y se conservan con sus productos
const SE_QUEDAN = ["boxes-de-regalo", "catas"];

// ── Nombres prolijos ─────────────────────────────────────────
const SIGLAS = {
  MB: "Malbec", CS: "Cabernet Sauvignon", CF: "Cabernet Franc", CH: "Chardonnay", SB: "Sauvignon Blanc",
  TO: "Torrontés", EB: "Extra Brut", PN: "Pinot Noir", SY: "Syrah", RVA: "Reserva", "RVA.": "Reserva",
};
const ACENTOS = {
  torrontes: "Torrontés", rose: "Rosé", angelica: "Angélica", tafi: "Tafí", limon: "Limón", melon: "Melón",
  anana: "Ananá", pinguino: "Pingüino", jamaica: "Jamaica", cafe: "Café", azucar: "Azúcar", cachaca: "Cachaça",
  maracuya: "Maracuyá", jalapeno: "Jalapeño", tonica: "Tónica", clasico: "Clásico", clasica: "Clásica",
  limited: "Limited", edicion: "Edición", vision: "Visión", aguila: "Águila", angel: "Ángel", unico: "Único",
  ultima: "Última", petalos: "Pétalos", ruben: "Rubén", jose: "José", maria: "María", garcia: "García",
};
const CHICAS = new Set(["de", "del", "la", "las", "los", "y", "con", "en", "sin", "al", "para", "el", "a", "e", "o", "x"]);
const ROMANOS = /^(i{1,3}|iv|v|vi{1,3}|ix|x)$/i;

function nombreProlijo(original) {
  const palabras = original.replace(/\s+-\s*|-\s+/g, " - ").replace(/\s+/g, " ").trim().split(" ");
  const salida = [];
  palabras.forEach((p, i) => {
    const may = p.toUpperCase();
    if (SIGLAS[may]) return salida.push(SIGLAS[may]);
    if (may === "SG" && /sangiovese/i.test(original)) return; // "SANGIOVESE SG"
    let m;
    // Blends con guion: "MB-CF" → "Malbec-Cabernet Franc"
    const SIGLA_BLEND = { ...SIGLAS, ME: "Merlot", C: "Cabernet" };
    if (/^[A-Z]{1,3}(-[A-Z]{1,3})+$/i.test(p) && p.split("-").every((s) => SIGLA_BLEND[s.toUpperCase()])) {
      return salida.push(p.split("-").map((s) => SIGLA_BLEND[s.toUpperCase()]).join("-"));
    }
    // "X500cc" → "500 cc"
    if ((m = p.match(/^x(\d+(?:[.,]\d+)?)(ml|cc|gr|g)$/i))) return salida.push(`${m[1]} ${m[2].toLowerCase()}`);
    // Medidas: 750ML, 700 ML, 1.5L, 1LT, 500CC, 65 GR.
    if ((m = p.match(/^(\d+(?:[.,]\d+)?)(ml|cc|l|lt|lts|gr|grs|g|kg)\.?$/i))) return salida.push(`${m[1]} ${m[2].toLowerCase().replace(/^lts?$/, "L").replace(/^l$/, "L").replace(/^grs?$/, "gr")}`);
    if (/^(ml|cc|l|lt|lts|gr|grs|g|kg)\.?$/i.test(p)) return salida.push(p.toLowerCase().replace(/\.$/, "").replace(/^lts?$/, "L").replace(/^l$/, "L").replace(/^grs?$/, "gr"));
    if ((m = p.match(/^x(\d+)$/i))) return salida.push(`x${m[1]}`);
    if (ROMANOS.test(p) && p.length > 1 && i > 0) return salida.push(may);
    if (/^\d/.test(p)) return salida.push(p.toLowerCase());
    const min = p.toLowerCase();
    const sinAcento = min.normalize("NFD").replace(/[̀-ͯ]/g, "");
    if (ACENTOS[sinAcento]) return salida.push(ACENTOS[sinAcento]);
    if (i > 0 && CHICAS.has(min)) return salida.push(min);
    salida.push(min.replace(/(^|[-/(.'])(\p{L})/gu, (t, a, b) => a + b.toUpperCase()));
  });
  return salida.join(" ").replace(/\s+-\s+/g, " - ").trim();
}

// Color (filtro de la tienda) según la categoría
const COLOR = { "vinos-tintos": "tinto", "vinos-blancos": "blanco", "vinos-rosados": "rosado" };

async function main() {
  const validos = productos.filter((p) => Number(p.precio) > 0 && !NO_VAN.includes(p.categoria_slug) && !NO_VAN_PRODUCTOS.includes(p.nombre.trim().toUpperCase()));
  const sinPrecio = productos.filter((p) => !(Number(p.precio) > 0));
  const lista = validos.map((p) => ({ ...p, nombreNuevo: nombreProlijo(p.nombre) }));

  console.log(`Productos en el archivo: ${productos.length}`);
  console.log(`  con foto: ${productos.filter((p) => p.foto).length} · sin foto: ${productos.filter((p) => !p.foto).length}`);
  console.log(`  se cargan: ${lista.length} · no se cargan por precio 0: ${sinPrecio.map((p) => p.nombre).join(", ")}`);
  console.log("Ejemplos de nombres:");
  lista.filter((_, i) => i % 37 === 0).forEach((p) => console.log(`  ${p.nombre}  →  ${p.nombreNuevo}`));
  if (!CARGAR) return console.log("\n(Vista previa. Para cargar: node database/importar/cargar-stock.js --cargar)");

  const colores = Object.fromEntries((await db.sequelize.query("SELECT id, valor FROM colores", { type: "SELECT" })).map((c) => [c.valor, c.id]));
  const t = await db.sequelize.transaction();
  const q = (sql, replacements = []) => db.sequelize.query(sql, { replacements, transaction: t });
  try {
    // 1) Categorías del Excel (por slug: si existe se actualiza nombre y orden).
    //    Antes, los renombres (Ron y cachaça → Ron, Fernet y amargos → Fernet) para no duplicarlas.
    const { ajustar } = require("./ajustar-categorias");
    await ajustar(q);
    const catId = {};
    for (const c of categorias) {
      const [[existe]] = await q("SELECT id FROM categorias WHERE slug = ? OR nombre = ?", [c.slug, c.nombre]);
      if (existe) {
        await q("UPDATE categorias SET nombre = ?, slug = ?, orden = ? WHERE id = ?", [c.nombre, c.slug, c.orden, existe.id]);
        catId[c.slug] = existe.id;
      } else {
        const [id] = await q("INSERT INTO categorias (nombre, slug, orden) VALUES (?, ?, ?)", [c.nombre, c.slug, c.orden]);
        catId[c.slug] = id;
      }
    }
    // Boxes y Catas, al final del menú
    for (const [i, slug] of SE_QUEDAN.entries()) await q("UPDATE categorias SET orden = ? WHERE slug = ?", [categorias.length + 1 + i, slug]);
    // …y después Boxes de regalo pasa abajo de Vinos rosados (Catas sigue al final)
    await ajustar(q);

    // 2) Borrar productos de prueba (los que no están en categorías que se quedan ni son del Excel)
    const slugsExcel = categorias.map((c) => c.slug);
    const [prueba] = await q(
      `SELECT p.id FROM productos p JOIN categorias c ON c.id = p.categoria_id
       WHERE c.slug NOT IN (?) AND p.id NOT IN (SELECT producto_id FROM catas)`,
      [[...SE_QUEDAN, ...slugsExcel]]
    );
    // También los de prueba que quedaron en categorías con el mismo slug (vinos-tintos, espumantes): son los creados antes de esta carga
    const [pruebaMismoSlug] = await q(
      `SELECT p.id FROM productos p JOIN categorias c ON c.id = p.categoria_id
       WHERE c.slug IN (?) AND NOT EXISTS (SELECT 1 FROM producto_imagenes i WHERE i.producto_id = p.id AND i.ruta LIKE '/img/productos/stock/%')
       AND p.nombre NOT IN (?)`,
      [slugsExcel, lista.map((p) => p.nombreNuevo)]
    );
    const borrar = [...new Set([...prueba, ...pruebaMismoSlug].map((r) => r.id))];
    if (borrar.length) {
      await q("DELETE FROM favoritos WHERE producto_id IN (?)", [borrar]);
      await q("DELETE FROM producto_colores WHERE producto_id IN (?)", [borrar]);
      await q("DELETE FROM especificaciones WHERE producto_id IN (?)", [borrar]).catch(() => {});
      await q("DELETE FROM productos WHERE id IN (?)", [borrar]);
    }

    // 3) Cargar / actualizar los reales
    let nuevos = 0, actualizados = 0;
    for (const p of lista) {
      const categoria = catId[p.categoria_slug];
      const color = colores[COLOR[p.categoria_slug] || "unico"] || colores.unico;
      const [[existe]] = await q("SELECT id FROM productos WHERE nombre = ? AND categoria_id = ?", [p.nombreNuevo, categoria]);
      let id;
      if (existe) {
        id = existe.id;
        await q("UPDATE productos SET precio = ?, stock = ?, color_id = ? WHERE id = ?", [p.precio, p.stock, color, id]);
        await q("DELETE FROM producto_imagenes WHERE producto_id = ?", [id]);
        await q("DELETE FROM producto_colores WHERE producto_id = ?", [id]);
        actualizados++;
      } else {
        [id] = await q(
          "INSERT INTO productos (nombre, categoria_id, color_id, precio, costo, stock) VALUES (?, ?, ?, ?, 0, ?)",
          [p.nombreNuevo, categoria, color, p.precio, p.stock]
        );
        nuevos++;
      }
      await q("INSERT INTO producto_colores (producto_id, color_id, orden) VALUES (?, ?, 0)", [id, color]);
      if (p.foto) await q("INSERT INTO producto_imagenes (producto_id, ruta, orden) VALUES (?, ?, 0)", [id, p.foto]);
    }

    // 4) Categorías viejas que quedaron vacías
    const [vacias] = await q(
      `SELECT c.id, c.nombre FROM categorias c WHERE c.slug NOT IN (?) AND NOT EXISTS (SELECT 1 FROM productos p WHERE p.categoria_id = c.id)`,
      [[...SE_QUEDAN, ...slugsExcel]]
    );
    if (vacias.length) {
      await q("DELETE FROM subcategorias WHERE categoria_id IN (?)", [vacias.map((c) => c.id)]).catch(() => {});
      await q("DELETE FROM categorias WHERE id IN (?)", [vacias.map((c) => c.id)]);
    }

    await t.commit();
    console.log(`\nListo: ${borrar.length} productos de prueba borrados, ${nuevos} cargados, ${actualizados} actualizados.`);
    if (vacias.length) console.log(`Categorías vacías borradas: ${vacias.map((c) => c.nombre).join(", ")}`);
  } catch (e) {
    await t.rollback();
    throw e;
  }
}

main()
  .then(() => db.sequelize.close())
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });

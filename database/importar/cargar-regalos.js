// Regalos Empresariales 2026: deja en "Boxes de regalo" solo los 4 boxes del PDF, con sus textos y fotos.
//   node database/importar/cargar-regalos.js            → muestra qué haría (no toca nada)
//   node database/importar/cargar-regalos.js --cargar   → aplica los cambios
//
// - Busca cada box por cómo empieza el nombre ("Box 1", "Box 2"...) dentro de la categoría Boxes de regalo.
//   Si existe lo actualiza (nombre, precio, textos y foto); si no existe lo crea.
// - Borra los otros productos de esa categoría (Box gourmet, Box personalizado, Box Plan B...).
//   Los pedidos que los tenían no se pierden: el ítem queda guardado sin el link al producto.
// - Las fotos tienen que estar en public/img/productos/regalos/ (vienen con el git pull).
// Se puede volver a correr: no duplica nada.
// Después de cargar, reiniciá la app (pm2 restart) para que el menú muestre las cantidades nuevas.
require("dotenv").config();
const fs = require("fs");
const path = require("path");
const db = require("../../src/model/database/models");

const CARGAR = process.argv.includes("--cargar");
const CARPETA_FOTOS = path.join(__dirname, "../../public/img/productos/regalos");

const BOXES = [
  {
    clave: "Box 1",
    nombre: "Box 1 · Vino en Box",
    precio: 14900,
    foto: "box-1-vino.webp",
    resumen: "Individual de cartón rígido, un detalle elegante y simple para agradecer o agasajar.",
    descripcion: "1 vino en caja individual de cartón rígido: un detalle elegante y simple para agradecer o agasajar.\n\nArmamos tu box a medida, adaptándonos a tus gustos, preferencias y presupuesto. Bolsa de regalo sin cargo y tarjeta para escribir una dedicatoria personalizada.",
    destacados: "Caja individual de cartón rígido\nVino a elección según tu presupuesto\nBolsa de regalo y tarjeta sin cargo",
  },
  {
    clave: "Box 2",
    nombre: "Box 2 · Vino + Copa",
    precio: 20900,
    foto: "box-2-vino-y-copa.webp",
    resumen: "La copa puede ir grabada con logo o nombre de la empresa. Caja premium con viruta decorativa.",
    descripcion: "1 vino + 1 copa. La copa puede ir grabada con el logo o el nombre de la empresa.\n\nCaja premium con viruta decorativa: clásico, sobrio y con un toque de distinción.",
    destacados: "Copa grabada con logo o nombre (opcional)\nCaja premium con viruta decorativa\nBolsa de regalo y tarjeta sin cargo",
  },
  {
    clave: "Box 3",
    nombre: "Box 3 · Vino / Espumante + Gourmet",
    precio: 39900,
    foto: "box-3-gourmet.webp",
    resumen: "1 vino o 1 espumante, aceitunas rellenas y dulces regionales. Un regalo completo y gourmet.",
    descripcion: "1 vino o 1 espumante, aceitunas rellenas y dulces regionales.\n\nCaja rígida triple con viruta decorativa: un regalo completo y gourmet, ideal para clientes especiales.",
    destacados: "1 vino o 1 espumante\nAceitunas rellenas y dulces regionales\nCaja rígida triple con viruta decorativa",
  },
  {
    clave: "Box 4",
    nombre: "Box 4 · 3 Vinos Premium + Espumante",
    precio: 59900,
    foto: "box-4-premium.webp",
    resumen: "Presentación en caja rígida de 4 unidades. La opción más completa, perfecta para compartir y celebrar.",
    descripcion: "3 vinos premium + 1 espumante Extra Brut.\n\nPresentación en caja rígida de 4 unidades: la opción más completa, perfecta para compartir y celebrar.",
    destacados: "3 vinos premium\n1 espumante Extra Brut\nCaja rígida de 4 unidades",
  },
];

async function main() {
  const faltan = BOXES.filter((b) => !fs.existsSync(path.join(CARPETA_FOTOS, b.foto)));
  if (faltan.length) throw new Error(`Faltan fotos en public/img/productos/regalos: ${faltan.map((b) => b.foto).join(", ")} (¿hiciste git pull?)`);

  const q = (sql, replacements = [], transaction) => db.sequelize.query(sql, { replacements, transaction, type: sql.trim().startsWith("SELECT") ? "SELECT" : undefined });
  const [cat] = await q("SELECT id FROM categorias WHERE slug = 'boxes-de-regalo'");
  if (!cat) throw new Error('No existe la categoría "boxes-de-regalo"');
  const actuales = await q("SELECT id, nombre FROM productos WHERE categoria_id = ? ORDER BY id", [cat.id]);

  // Qué producto actual corresponde a cada box del PDF
  const plan = BOXES.map((b) => ({ ...b, actual: actuales.find((p) => p.nombre.trim().toLowerCase().startsWith(b.clave.toLowerCase())) }));
  const usados = new Set(plan.filter((b) => b.actual).map((b) => b.actual.id));
  const borrar = actuales.filter((p) => !usados.has(p.id));

  plan.forEach((b) => console.log(b.actual ? `Actualizar #${b.actual.id} "${b.actual.nombre}" → "${b.nombre}"` : `Crear "${b.nombre}"`));
  borrar.forEach((p) => console.log(`Borrar #${p.id} "${p.nombre}"`));
  if (!CARGAR) return console.log("\n(Vista previa. Para aplicar: node database/importar/cargar-regalos.js --cargar)");

  const [color] = await q("SELECT id FROM colores WHERE valor = 'unico'");
  const t = await db.sequelize.transaction();
  try {
    for (const b of plan) {
      let id = b.actual && b.actual.id;
      if (id) {
        await q("UPDATE productos SET nombre = ?, precio = ?, precio_mayor = NULL, resumen = ?, descripcion = ?, destacados = ? WHERE id = ?",
          [b.nombre, b.precio, b.resumen, b.descripcion, b.destacados, id], t);
      } else {
        [id] = await q(
          "INSERT INTO productos (nombre, categoria_id, color_id, precio, costo, stock, etiqueta, resumen, descripcion, destacados) VALUES (?, ?, ?, ?, 0, 12, 'Regalo', ?, ?, ?)",
          [b.nombre, cat.id, color ? color.id : 1, b.precio, b.resumen, b.descripcion, b.destacados], t);
        await q("INSERT INTO producto_colores (producto_id, color_id, orden) VALUES (?, ?, 0)", [id, color ? color.id : 1], t);
      }
      await q("DELETE FROM producto_imagenes WHERE producto_id = ?", [id], t);
      await q("INSERT INTO producto_imagenes (producto_id, ruta, orden) VALUES (?, ?, 0)", [id, `/img/productos/regalos/${b.foto}`], t);
    }
    if (borrar.length) await q("DELETE FROM productos WHERE id IN (?)", [borrar.map((p) => p.id)], t);
    await t.commit();
    console.log(`\nListo: ${plan.length} boxes cargados, ${borrar.length} borrados. Reiniciá la app (pm2 restart).`);
  } catch (e) {
    await t.rollback();
    throw e;
  }
}

main()
  .then(() => db.sequelize.close())
  .catch((e) => {
    console.error(e.message || e);
    process.exit(1);
  });

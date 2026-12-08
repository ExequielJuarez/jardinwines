// Ajustes de categorías pedidos por la tienda:
//   - "Ron y cachaça" pasa a llamarse "Ron" (/categoria/ron)
//   - "Fernet y amargos" pasa a llamarse "Fernet" (/categoria/fernet)
//   - "Boxes de regalo" va en el menú justo abajo de "Vinos rosados"; "Catas" queda al final.
//
//   node database/importar/ajustar-categorias.js            → muestra qué haría
//   node database/importar/ajustar-categorias.js --cargar   → lo aplica
// Se puede volver a correr. También lo usa cargar-stock.js.
require("dotenv").config();

const RENOMBRAR = [
  { slugViejo: "ron-y-cachaca", nombre: "Ron", slug: "ron" },
  { slugViejo: "fernet-y-amargos", nombre: "Fernet", slug: "fernet" },
];
const DESPUES_DE = { "boxes-de-regalo": "vinos-rosados" };
const AL_FINAL = ["catas"];

// q(sql, replacements) → resultado de sequelize.query. Devuelve la lista de cambios hechos.
async function ajustar(q) {
  const cambios = [];
  for (const r of RENOMBRAR) {
    const [[vieja]] = await q("SELECT id, nombre, slug FROM categorias WHERE slug = ?", [r.slugViejo]);
    const [[nueva]] = await q("SELECT id FROM categorias WHERE slug = ?", [r.slug]);
    if (vieja && !nueva) {
      await q("UPDATE categorias SET nombre = ?, slug = ? WHERE id = ?", [r.nombre, r.slug, vieja.id]);
      cambios.push(`"${vieja.nombre}" → "${r.nombre}"`);
    } else if (nueva) {
      await q("UPDATE categorias SET nombre = ? WHERE id = ?", [r.nombre, nueva.id]);
    }
  }

  // Orden del menú
  const [filas] = await q("SELECT id, slug, orden FROM categorias ORDER BY orden, id");
  const movidas = new Set([...Object.keys(DESPUES_DE), ...AL_FINAL]);
  const lista = filas.filter((c) => !movidas.has(c.slug));
  for (const [slug, ancla] of Object.entries(DESPUES_DE)) {
    const fila = filas.find((c) => c.slug === slug);
    if (!fila) continue;
    const i = lista.findIndex((c) => c.slug === ancla);
    lista.splice(i === -1 ? lista.length : i + 1, 0, fila);
  }
  AL_FINAL.forEach((slug) => {
    const fila = filas.find((c) => c.slug === slug);
    if (fila) lista.push(fila);
  });
  let reordenadas = 0;
  for (const [i, c] of lista.entries()) {
    if (c.orden !== i + 1) {
      await q("UPDATE categorias SET orden = ? WHERE id = ?", [i + 1, c.id]);
      reordenadas++;
    }
  }
  if (reordenadas) cambios.push(`orden del menú actualizado (${reordenadas} categorías)`);
  return cambios;
}

module.exports = { ajustar, RENOMBRAR };

if (require.main === module) {
  const db = require("../../src/model/database/models");
  const aplicar = process.argv.includes("--cargar");
  (async () => {
    const t = await db.sequelize.transaction();
    const q = (sql, replacements = []) => db.sequelize.query(sql, { replacements, transaction: t });
    const cambios = await ajustar(q);
    if (aplicar) await t.commit();
    else await t.rollback();
    console.log(cambios.length ? cambios.map((c) => "  - " + c).join("\n") : "  Ya estaba todo ajustado.");
    if (!aplicar) console.log("\n(Vista previa. Para aplicar: node database/importar/ajustar-categorias.js --cargar)");
    else console.log("\nListo.");
    await db.sequelize.close();
  })().catch((e) => {
    console.error("❌", e.message);
    process.exit(1);
  });
}

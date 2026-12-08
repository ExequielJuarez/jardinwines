// Limpieza de seguridad y datos de prueba.
//   node database/importar/limpiar-seguridad.js           → solo muestra lo que haría
//   node database/importar/limpiar-seguridad.js --cargar  → lo aplica
//
// 1) Borra las cuentas de prueba de la plantilla, cuyas contraseñas están publicadas en la
//    documentación (super@tienda.com es SUPERADMIN: cualquiera podría entrar al panel).
//    Sus pedidos y favoritos no se pierden: los pedidos quedan sin usuario (como invitado).
// 2) Corrige datos inconsistentes: "precio por caja" igual o mayor al precio normal.
require("dotenv").config();
const db = require("../../src/model/database/models");

const CUENTAS_DE_PRUEBA = ["super@tienda.com", "admin@tienda.com", "demo@tienda.com", "ana.perez@gmail.com"];
const aplicar = process.argv.includes("--cargar");

(async () => {
  const q = (sql, replacements, t) => db.sequelize.query(sql, { replacements, transaction: t });

  const [cuentas] = await q("SELECT id, email, rol FROM usuarios WHERE email IN (:emails)", { emails: CUENTAS_DE_PRUEBA });
  const [precios] = await q("SELECT id, nombre, precio, precio_mayor FROM productos WHERE precio_mayor IS NOT NULL AND precio_mayor >= precio");

  console.log(cuentas.length ? "Cuentas de prueba a borrar:" : "No hay cuentas de prueba.");
  cuentas.forEach((c) => console.log(`  - #${c.id} ${c.email} (${c.rol})`));
  console.log(precios.length ? "Productos con precio por caja inválido (se quita):" : "Precios por caja: todo bien.");
  precios.forEach((p) => console.log(`  - #${p.id} ${p.nombre}: precio ${p.precio}, por caja ${p.precio_mayor}`));

  if (!aplicar) {
    console.log("\n(Vista previa. Para aplicar: node database/importar/limpiar-seguridad.js --cargar)");
    return db.sequelize.close();
  }

  await db.sequelize.transaction(async (t) => {
    const ids = cuentas.map((c) => c.id);
    if (ids.length) {
      await q("UPDATE pedidos SET usuario_id = NULL WHERE usuario_id IN (:ids)", { ids }, t);
      await q("DELETE FROM favoritos WHERE usuario_id IN (:ids)", { ids }, t);
      await q("UPDATE contenido_inicio SET usuario_id = NULL WHERE usuario_id IN (:ids)", { ids }, t);
      await q("DELETE FROM usuarios WHERE id IN (:ids)", { ids }, t);
    }
    if (precios.length) await q("UPDATE productos SET precio_mayor = NULL WHERE id IN (:ids)", { ids: precios.map((p) => p.id) }, t);
  });
  console.log(`\nListo: ${cuentas.length} cuentas de prueba borradas, ${precios.length} precios por caja corregidos.`);
  await db.sequelize.close();
})().catch((e) => {
  console.error("❌", e.message);
  process.exit(1);
});

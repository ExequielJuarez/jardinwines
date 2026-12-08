// Crea (o actualiza) las cuentas que administran la tienda y borra el admin de fábrica.
//   node database/importar/crear-admins.js
//
// Pide la contraseña de cada cuenta al correrlo (no se escribe en pantalla ni queda guardada
// en ningún archivo del repositorio). Se puede volver a correr para cambiar las contraseñas.
//   - jardinwines@gmail.com           → superadmin (todo el panel + editor de la página de inicio)
//   - empleadosjardinwines@gmail.com  → admin (todo el panel menos el editor de inicio)
// Cuando las dos quedan creadas, se borra la cuenta de fábrica admin@jardinwines.com (admin / admin1234).
require("dotenv").config();
const readline = require("readline");
const bcrypt = require("bcryptjs");
const db = require("../../src/model/database/models");
const { ADMIN } = require("../../src/helpers/adminFijo");

const CUENTAS = [
  { email: "jardinwines@gmail.com", nombre: "Jardín Wines", apellido: "Dueño", rol: "superadmin" },
  { email: "empleadosjardinwines@gmail.com", nombre: "Empleados", apellido: "Jardín Wines", rol: "admin" },
];

// Pregunta sin mostrar lo que se escribe (muestra * por cada letra). Una sola lectura de teclado para todo.
const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY });
let oculto = false;
rl._writeToOutput = (s) => {
  if (!oculto) rl.output.write(s);
  else if (s.includes("\n") || s.includes("\r")) rl.output.write("\n");
  else if (process.stdin.isTTY) rl.output.write("*".repeat(s.length));
};
const lineas = [];
let esperando = null;
rl.on("line", (l) => (esperando ? (esperando(l), (esperando = null)) : lineas.push(l)));
function preguntarOculto(texto) {
  oculto = false;
  rl.output.write(texto);
  oculto = true;
  return new Promise((resolve) => {
    const listo = (l) => {
      oculto = false;
      if (!process.stdin.isTTY) rl.output.write("\n");
      resolve(l);
    };
    if (lineas.length) listo(lineas.shift());
    else esperando = listo;
  });
}

async function pedirClave(email) {
  for (;;) {
    const clave = await preguntarOculto(`Contraseña para ${email}: `);
    if (clave.length < 8) {
      console.log("  Tiene que tener al menos 8 caracteres. Probá de nuevo.");
      continue;
    }
    const otra = await preguntarOculto("Repetila: ");
    if (clave !== otra) {
      console.log("  No coinciden. Probá de nuevo.");
      continue;
    }
    return clave;
  }
}

(async () => {
  console.log("Cuentas del panel de Jardín Wines\n");
  const claves = [];
  for (const c of CUENTAS) claves.push(await pedirClave(c.email));
  rl.close();

  const q = (sql, replacements, t) => db.sequelize.query(sql, { replacements, transaction: t });
  await db.sequelize.transaction(async (t) => {
    for (const [i, c] of CUENTAS.entries()) {
      const hash = bcrypt.hashSync(claves[i], 10);
      const [[existe]] = await q("SELECT id FROM usuarios WHERE email = ?", [c.email], t);
      if (existe) await q("UPDATE usuarios SET password = ?, rol = ? WHERE id = ?", [hash, c.rol, existe.id], t);
      else await q("INSERT INTO usuarios (nombre, apellido, email, password, rol, newsletter) VALUES (?, ?, ?, ?, ?, 0)", [c.nombre, c.apellido, c.email, hash, c.rol], t);
      console.log(`  ✓ ${c.email} (${c.rol}) ${existe ? "actualizada" : "creada"}`);
    }
    // El admin de fábrica ya no hace falta: se borra (sus pedidos, si tuviera, quedan como invitado)
    const [[fabrica]] = await q("SELECT id FROM usuarios WHERE email = ?", [ADMIN.email], t);
    if (fabrica) {
      await q("UPDATE pedidos SET usuario_id = NULL WHERE usuario_id = ?", [fabrica.id], t);
      await q("DELETE FROM favoritos WHERE usuario_id = ?", [fabrica.id], t);
      await q("UPDATE contenido_inicio SET usuario_id = NULL WHERE usuario_id = ?", [fabrica.id], t);
      await q("DELETE FROM usuarios WHERE id = ?", [fabrica.id], t);
      console.log(`  ✓ Cuenta de fábrica ${ADMIN.email} borrada`);
    }
  });
  console.log("\nListo. Reiniciá la tienda (pm2 restart jardinwines) para cerrar las sesiones abiertas del admin viejo.");
  await db.sequelize.close();
})().catch((e) => {
  console.error("❌", e.message);
  process.exit(1);
});

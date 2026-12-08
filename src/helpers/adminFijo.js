// Usuario administrador fijo de la tienda.
// Se crea al instalar la base (npm run db:instalar) y al arrancar la app, solo si la tienda
// todavía no tiene otras cuentas de admin (las reales se crean con database/importar/crear-admins.js).
// Para entrar: usuario "admin" (o admin@jardinwines.com) y contraseña "admin1234".
const bcrypt = require("bcryptjs");

const ADMIN = {
  usuario: "admin",
  email: "admin@jardinwines.com",
  password: "admin1234",
  nombre: "Admin",
  apellido: "Jardín Wines",
  rol: "superadmin",
};

// SQL que lo crea si falta (no pisa la contraseña si ya existe y alguien la cambió)
function sqlCrear() {
  const hash = bcrypt.hashSync(ADMIN.password, 10);
  return {
    sql: `INSERT INTO usuarios (nombre, apellido, email, password, rol, newsletter)
          VALUES (?, ?, ?, ?, ?, 0)
          ON DUPLICATE KEY UPDATE rol = VALUES(rol)`,
    valores: [ADMIN.nombre, ADMIN.apellido, ADMIN.email, hash, ADMIN.rol],
  };
}

// Con Sequelize (al arrancar la app).
// Seguridad: si en el .env está ADMIN_PASSWORD, esa pasa a ser la contraseña del admin
// (así no queda "admin1234" en la tienda publicada). Si en producción sigue la de fábrica, avisa.
async function asegurar(sequelize) {
  // Si la tienda ya tiene sus propias cuentas de admin (database/importar/crear-admins.js),
  // el admin de fábrica no se vuelve a crear. Solo se crea si no queda ningún admin, para no quedar afuera.
  const [[otros]] = await sequelize.query(
    "SELECT COUNT(*) AS n FROM usuarios WHERE rol IN ('admin', 'superadmin') AND email <> ?",
    { replacements: [ADMIN.email] }
  );
  if (Number(otros.n) > 0) return;

  const { sql, valores } = sqlCrear();
  await sequelize.query(sql, { replacements: valores });

  const nueva = process.env.ADMIN_PASSWORD;
  if (nueva && nueva.length >= 8) {
    const [[fila]] = await sequelize.query("SELECT password FROM usuarios WHERE email = ?", { replacements: [ADMIN.email] });
    if (fila && !bcrypt.compareSync(nueva, fila.password)) {
      await sequelize.query("UPDATE usuarios SET password = ? WHERE email = ?", { replacements: [bcrypt.hashSync(nueva, 10), ADMIN.email] });
      console.log("🔐 Contraseña del admin actualizada desde ADMIN_PASSWORD");
    }
  } else if (process.env.NODE_ENV === "production") {
    const [[fila]] = await sequelize.query("SELECT password FROM usuarios WHERE email = ?", { replacements: [ADMIN.email] });
    if (fila && bcrypt.compareSync(ADMIN.password, fila.password)) {
      console.warn("⚠️  El admin sigue con la contraseña de fábrica (admin1234). Poné ADMIN_PASSWORD en el .env o cambiala en Mi cuenta.");
    }
  }
}

// En el login se puede escribir "admin" en lugar del email
const emailDeLogin = (valor) => (String(valor || "").trim().toLowerCase() === ADMIN.usuario ? ADMIN.email : valor);

module.exports = { ADMIN, sqlCrear, asegurar, emailDeLogin };

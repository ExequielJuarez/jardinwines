// Usuario administrador fijo de la tienda.
// Se crea siempre (también en producción): al instalar la base (npm run db:instalar,
// incluso con --vacia) y cada vez que arranca la app, si no existe.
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

// Con Sequelize (al arrancar la app)
async function asegurar(sequelize) {
  const { sql, valores } = sqlCrear();
  await sequelize.query(sql, { replacements: valores });
}

// En el login se puede escribir "admin" en lugar del email
const emailDeLogin = (valor) => (String(valor || "").trim().toLowerCase() === ADMIN.usuario ? ADMIN.email : valor);

module.exports = { ADMIN, sqlCrear, asegurar, emailDeLogin };

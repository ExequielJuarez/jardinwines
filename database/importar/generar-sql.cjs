// Genera database/datos-prueba.sql de Jardín Wines a partir de database/importar/catalogo.json
// (productos sacados del Instagram @jardinwinestuc).
//   node database/importar/generar-sql.cjs database/importar/catalogo.json database/datos-prueba.sql database/datos-prueba.sql
// El tercer archivo (el .sql actual) se usa para conservar los usuarios de prueba y la dirección demo.
const fs = require("fs");
const [, , ENTRADA, SALIDA, VIEJO] = process.argv;
const { categorias: cats, productos } = JSON.parse(fs.readFileSync(ENTRADA, "utf8"));
const viejo = fs.readFileSync(VIEJO, "utf8").replace(/\r\n/g, "\n");

const q = (v) => (v === null || v === undefined ? "NULL" : typeof v === "number" ? String(v) : "'" + String(v).replace(/\\/g, "\\\\").replace(/'/g, "''") + "'");

const categorias = cats.map((c, i) => ({ id: i + 1, nombre: c.nombre, slug: c.slug, orden: i + 1 }));
const catId = Object.fromEntries(categorias.map((c) => [c.nombre, c.id]));

const filasProd = [], filasCol = [], filasImg = [];
for (const p of productos) {
  if (!catId[p.categoria]) throw new Error(`Categoría desconocida: ${p.categoria} (${p.nombre})`);
  filasProd.push(`  (${[p.id, q(p.nombre), catId[p.categoria], "NULL", 1, p.precio, p.precio_caja, 0, p.stock ?? 12, "NULL", q(p.etiqueta), q(p.resumen), "NULL", "NULL"].join(", ")})`);
  filasCol.push(`  (${p.id}, 1, 0)`);
  (p.imagenes || []).forEach((a, i) => filasImg.push(`  (${p.id}, ${q("/img/productos/" + a)}, ${i})`));
}

const usuarios = viejo.match(/-- ── Usuarios[\s\S]*?;\n/)[0].replace(/'Magic Tecno'|'OneBarber'/, "'Jardín Wines'");
const direccionDemo = `-- Dirección guardada del cliente demo (se usa para completar el checkout)
UPDATE usuarios SET dni = '30111222', calle = 'Av. Mate de Luna', altura = '1850', codigo_postal = '4000',
       ciudad = 'San Miguel de Tucumán', provincia = 'Tucumán'
WHERE email = 'demo@tienda.com';
`;

const sql = `-- ==========================================================
-- JARDÍN WINES — Datos iniciales
--
-- Cargar DESPUÉS de schema.sql (borra y vuelve a cargar todo).
--
-- Catálogo armado con los productos y promos del Instagram @jardinwinestuc:
-- ${categorias.length} categorías, ${productos.length} productos y ${filasImg.length} fotos (en public/img/productos).
-- Cada producto tiene precio por unidad (precio) y precio por caja (precio_mayor):
-- desde 6 botellas, iguales o surtidas, todo el pedido va a precio por caja.
-- Precios de referencia: revisalos desde el panel antes de publicar.
--
-- Usuarios de prueba:
--   Cliente  demo@tienda.com   /  Demo1234
--   Admin    admin  /  admin1234   (o admin@jardinwines.com; se crea siempre, también en producción)
--   Super    super@tienda.com  /  Super1234
--
-- Uso:  npm run db:instalar   (carga schema.sql + este archivo)
-- ==========================================================

USE tienda_jardinwines;
SET NAMES utf8mb4;
SET time_zone = '-03:00';

SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE cata_reservas;
TRUNCATE TABLE catas;
TRUNCATE TABLE club_suscripciones;
TRUNCATE TABLE notificaciones;
TRUNCATE TABLE arrepentimientos;
TRUNCATE TABLE pedido_items;
TRUNCATE TABLE pedidos;
TRUNCATE TABLE favoritos;
TRUNCATE TABLE especificaciones;
TRUNCATE TABLE producto_imagenes;
TRUNCATE TABLE producto_colores;
TRUNCATE TABLE productos;
TRUNCATE TABLE colores;
TRUNCATE TABLE subcategorias;
TRUNCATE TABLE categorias;
TRUNCATE TABLE cupones;
TRUNCATE TABLE usuarios;
SET FOREIGN_KEY_CHECKS = 1;
ALTER TABLE pedidos AUTO_INCREMENT = 1001;

${usuarios}
-- ── Categorías ──────────────────────────────────────────
INSERT INTO categorias (id, nombre, slug, orden) VALUES
${categorias.map((c) => `  (${c.id}, ${q(c.nombre)}, ${q(c.slug)}, ${c.orden})`).join(",\n")};

-- ── Colores (los productos se venden en una sola presentación) ───
INSERT INTO colores (id, valor, nombre, hex, orden) VALUES
  (1, 'unico', 'Único', '#e9dccb', 1),
  (2, 'tinto', 'Tinto', '#6b0f2a', 2),
  (3, 'blanco', 'Blanco', '#efe3b0', 3),
  (4, 'rosado', 'Rosado', '#f2a7b4', 4);

-- ── Productos ────────────────────────────────────────────
INSERT INTO productos (id, nombre, categoria_id, subcategoria_id, color_id, precio, precio_mayor, costo, stock, talles, etiqueta, resumen, descripcion, destacados) VALUES
${filasProd.join(",\n")};

INSERT INTO producto_colores (producto_id, color_id, orden) VALUES
${filasCol.join(",\n")};

-- Fotos (orden 0 = la principal)
INSERT INTO producto_imagenes (producto_id, ruta, orden) VALUES
${filasImg.join(",\n")};

-- ── Cupones ─────────────────────────────────────────────
INSERT INTO cupones (codigo, descripcion, porcentaje, activo, vence_en) VALUES
  ('BIENVENIDA', '10% off en tu primera compra', 0.1000, 1, NULL),
  ('JARDIN5', '5% off de prueba', 0.0500, 1, NULL);

${direccionDemo}`;
fs.writeFileSync(SALIDA, sql);
console.log(categorias.map((c) => `${c.nombre}(${productos.filter((p) => p.categoria === c.nombre).length})`).join(" · "));
console.log("productos", filasProd.length, "imagenes", filasImg.length);

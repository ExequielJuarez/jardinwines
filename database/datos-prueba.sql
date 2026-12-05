-- ==========================================================
-- JARDÍN WINES — Datos iniciales
--
-- Cargar DESPUÉS de schema.sql (borra y vuelve a cargar todo).
--
-- Catálogo armado con los productos y promos del Instagram @jardinwinestuc:
-- 9 categorías, 31 productos y 23 fotos (en public/img/productos).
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

-- ── Usuarios ─────────────────────────────────────────────
INSERT INTO usuarios (id, nombre, apellido, email, telefono, password, google_id, rol, newsletter) VALUES
  (1, 'Cliente', 'Demo', 'demo@tienda.com', '381 555 4444', '$2b$10$jX3V6AhKp.Par41X/kOWfelfguSzaU4z/IZkvYOv0UHGBQ/6Rl2Oy', NULL, 'cliente', 1),
  (2, 'Admin', 'Jardín Wines', 'admin@jardinwines.com', NULL, '$2b$10$X1M1JnjVhOhvGYvTr5oKDOwaAZy9pXxjbGnLtMej77mDMdm3rePlO', NULL, 'superadmin', 0),
  (3, 'Ana', 'Pérez', 'ana.perez@gmail.com', NULL, NULL, 'demo-ana.perez@gmail.com', 'cliente', 0),
  (4, 'Super', 'Admin', 'super@tienda.com', NULL, '$2b$10$AhElj/1kwG2mSrQCEpRKI.eaaUIicEpYgvqxK2sckmrfVXodWJpke', NULL, 'superadmin', 0);

-- ── Categorías ──────────────────────────────────────────
INSERT INTO categorias (id, nombre, slug, orden) VALUES
  (1, 'Vinos tintos', 'vinos-tintos', 1),
  (2, 'Blancos y rosados', 'blancos-y-rosados', 2),
  (3, 'Espumantes', 'espumantes', 3),
  (4, 'Destilados', 'destilados', 4),
  (5, 'Aperitivos', 'aperitivos', 5),
  (6, 'Boxes de regalo', 'boxes-de-regalo', 6),
  (7, 'Combos y promos', 'combos-y-promos', 7),
  (8, 'Accesorios', 'accesorios', 8),
  (9, 'Catas', 'catas', 9);

-- ── Colores (los productos se venden en una sola presentación) ───
INSERT INTO colores (id, valor, nombre, hex, orden) VALUES
  (1, 'unico', 'Único', '#e9dccb', 1),
  (2, 'tinto', 'Tinto', '#6b0f2a', 2),
  (3, 'blanco', 'Blanco', '#efe3b0', 3),
  (4, 'rosado', 'Rosado', '#f2a7b4', 4);

-- ── Productos ────────────────────────────────────────────
INSERT INTO productos (id, nombre, categoria_id, subcategoria_id, color_id, precio, precio_mayor, costo, stock, talles, etiqueta, resumen, descripcion, destacados) VALUES
  (101, 'Argana Cabernet Sauvignon 750 ml', 1, NULL, 1, 15900, 13500, 0, 12, NULL, '2da al 50%', 'Promo: llevando dos, la segunda unidad sale al 50%.', NULL, NULL),
  (102, 'Sombrero Malbec 750 ml', 1, NULL, 1, 14500, 12300, 0, 12, NULL, '2da al 50%', 'Malbec frutado y amable. Promo: segunda unidad al 50%.', NULL, NULL),
  (103, 'Tinto Negro Malbec 750 ml', 1, NULL, 1, 13900, 11800, 0, 12, NULL, '3x2', 'Promo 3x2: llevás 3 y pagás 2.', NULL, NULL),
  (104, '4000 Blue Malbec 750 ml', 1, NULL, 1, 14500, 12300, 0, 12, NULL, 'Cyber Jardín', 'Cyber Jardín: 2 unidades por $21.750.', NULL, NULL),
  (105, 'La Flor Cabernet Sauvignon / Malbec 750 ml', 1, NULL, 1, 17200, 14600, 0, 12, NULL, 'Cyber Jardín', 'Corte de Cabernet Sauvignon y Malbec. 2 unidades por $25.750.', NULL, NULL),
  (106, 'Cayado Cabernet Sauvignon 750 ml', 1, NULL, 1, 18500, 15700, 0, 12, NULL, '3x2', '"Un vino sin risas, un vino perdido". Promo 3x2.', NULL, NULL),
  (107, 'Tucumen Malbec 750 ml', 1, NULL, 1, 11400, 9700, 0, 12, NULL, 'Tucumano', 'Malbec de los Valles Calchaquíes tucumanos. 2 unidades por $17.050.', NULL, NULL),
  (108, 'Saurus Pinot Noir 750 ml', 1, NULL, 1, 16900, 14400, 0, 12, NULL, NULL, 'Pinot Noir patagónico, fresco y elegante.', NULL, NULL),
  (109, 'Siempre Tengo un Plan B Malbec 750 ml', 1, NULL, 1, 15800, 13400, 0, 12, NULL, NULL, 'El vino ideal para regalar: también viene en box con copa.', NULL, NULL),
  (110, 'El Enemigo Malbec 750 ml', 1, NULL, 1, 39500, 35500, 0, 12, NULL, 'Premium', 'Bodega Aleanna, de Alejandro Vigil. Un clásico de alta gama.', NULL, NULL),
  (111, 'Zaha Malbec 750 ml', 1, NULL, 1, 24900, 21900, 0, 12, NULL, NULL, 'Malbec de altura de Valle de Uco.', NULL, NULL),
  (201, 'Luna de Cuarzo Torrontés 750 ml', 2, NULL, 1, 12900, 10900, 0, 12, NULL, 'Tucumano', 'Torrontés de los Valles Calchaquíes, aromático y fresco.', NULL, NULL),
  (202, 'Rosado de Malbec 750 ml', 2, NULL, 1, 11900, 9900, 0, 12, NULL, NULL, 'Rosado fresco para el verano.', NULL, NULL),
  (301, 'Espumante Extra Brut 750 ml', 3, NULL, 1, 13900, 11800, 0, 12, NULL, NULL, 'Burbujas finas para brindar en las fiestas.', NULL, NULL),
  (401, 'Gin Beefeater Pink Strawberry 700 ml', 4, NULL, 1, 32900, 29600, 0, 12, NULL, '10% OFF', 'Gin London Dry con frutilla. Ideal con tónica y frutos rojos.', NULL, NULL),
  (402, 'Vodka Absolut Saborizado 700 ml', 4, NULL, 1, 21900, 19700, 0, 12, NULL, '10% OFF', 'Sabores: Mango, Raspberri, Vanilia y Peach (consultá disponibilidad).', NULL, NULL),
  (403, 'Gin Heraclito 750 ml', 4, NULL, 1, 16900, 14900, 0, 12, NULL, NULL, 'Gin nacional, seco y cítrico.', NULL, NULL),
  (501, 'Carpano Rosso 950 ml', 5, NULL, 1, 9900, 8900, 0, 12, NULL, '10% OFF', 'Vermouth italiano clásico, para el aperitivo de siempre.', NULL, NULL),
  (502, 'Carpano Bianco 950 ml', 5, NULL, 1, 9900, 8900, 0, 12, NULL, '10% OFF', 'Vermouth blanco, suave y floral. Ideal con soda y limón.', NULL, NULL),
  (601, 'Box 1 · Vino en caja de cartón rígido', 6, NULL, 1, 14900, 14900, 0, 12, NULL, 'Regalo', 'Un vino a elección en caja individual de cartón rígido: un detalle elegante y simple.', NULL, NULL),
  (602, 'Box 2 · Vino + copa', 6, NULL, 1, 20900, 20900, 0, 12, NULL, 'Regalo', 'Caja premium con viruta decorativa. La copa puede ir grabada con un logo o nombre.', NULL, NULL),
  (603, 'Box 3 · Vino + espumante + gourmet', 6, NULL, 1, 39900, 39900, 0, 12, NULL, 'Regalo', '1 vino, 1 espumante, aceitunas rellenas y dulces regionales en caja rígida triple.', NULL, NULL),
  (604, 'Box 4 · 3 vinos premium + espumante', 6, NULL, 1, 59900, 59900, 0, 12, NULL, 'Regalo', '3 vinos premium y 1 espumante Extra Brut en caja rígida de 4 unidades.', NULL, NULL),
  (605, 'Box gourmet · Vino + copa + delicatessen', 6, NULL, 1, 34900, 34900, 0, 12, NULL, NULL, 'Vino, copa y productos gourmet. Ideal para regalos empresariales.', NULL, NULL),
  (606, 'Box personalizado (armalo a tu gusto)', 6, NULL, 1, 12900, 12900, 0, 12, NULL, 'A medida', 'Elegí tus vinos, el tamaño de la caja y sumale copas, bombones o accesorios. Precio base de la caja.', NULL, NULL),
  (607, 'Regalo empresarial · Box Plan B', 6, NULL, 1, 20900, 18900, 0, 12, NULL, 'Empresas', 'Boxes para equipos y clientes. Bolsa de regalo y tarjeta personalizada sin cargo.', NULL, NULL),
  (701, 'Combo Vodka Sernova saborizado + Cepita', 7, NULL, 1, 11900, 11900, 0, 12, NULL, 'Combo', 'Vodka Sernova saborizado + jugo Cepita de 1 litro.', NULL, NULL),
  (702, 'Combo Gin Heraclito + tónica + frutos rojos', 7, NULL, 1, 21900, 21900, 0, 12, NULL, 'Combo', 'Gin Heraclito, agua tónica Paso de los Toros y frutos rojos congelados.', NULL, NULL),
  (801, 'Copa de cristal para vino', 8, NULL, 1, 6900, 5900, 0, 12, NULL, NULL, 'Copa de cristal. Se puede grabar con nombre o logo.', NULL, NULL),
  (802, 'Sacacorchos de dos tiempos', 8, NULL, 1, 8900, 7900, 0, 12, NULL, NULL, 'Sacacorchos profesional de mozo.', NULL, NULL);

INSERT INTO producto_colores (producto_id, color_id, orden) VALUES
  (101, 1, 0),
  (102, 1, 0),
  (103, 1, 0),
  (104, 1, 0),
  (105, 1, 0),
  (106, 1, 0),
  (107, 1, 0),
  (108, 1, 0),
  (109, 1, 0),
  (110, 1, 0),
  (111, 1, 0),
  (201, 1, 0),
  (202, 1, 0),
  (301, 1, 0),
  (401, 1, 0),
  (402, 1, 0),
  (403, 1, 0),
  (501, 1, 0),
  (502, 1, 0),
  (601, 1, 0),
  (602, 1, 0),
  (603, 1, 0),
  (604, 1, 0),
  (605, 1, 0),
  (606, 1, 0),
  (607, 1, 0),
  (701, 1, 0),
  (702, 1, 0),
  (801, 1, 0),
  (802, 1, 0);

-- Fotos (orden 0 = la principal)
INSERT INTO producto_imagenes (producto_id, ruta, orden) VALUES
  (101, '/img/productos/argana-cabernet.png', 0),
  (102, '/img/productos/sombrero-malbec.png', 0),
  (103, '/img/productos/tinto-negro-malbec.png', 0),
  (104, '/img/productos/4000-blue-malbec.png', 0),
  (105, '/img/productos/la-flor.png', 0),
  (106, '/img/productos/cayado-cabernet.png', 0),
  (107, '/img/productos/tucumen-malbec.png', 0),
  (401, '/img/productos/beefeater-pink.png', 0),
  (402, '/img/productos/absolut-sabores.png', 0),
  (501, '/img/productos/carpano.png', 0),
  (502, '/img/productos/carpano.png', 0),
  (601, '/img/productos/box-1-2.png', 0),
  (602, '/img/productos/box-1-2.png', 0),
  (602, '/img/productos/box-plan-b.png', 1),
  (603, '/img/productos/box-3-4.png', 0),
  (604, '/img/productos/box-3-4.png', 0),
  (605, '/img/productos/box-gourmet.png', 0),
  (605, '/img/productos/box-equipo.png', 1),
  (606, '/img/productos/box-personalizado.png', 0),
  (607, '/img/productos/box-plan-b.png', 0),
  (607, '/img/productos/box-equipo.png', 1),
  (701, '/img/productos/combo-sernova-cepita.png', 0),
  (702, '/img/productos/combo-gin-heraclito.png', 0);

-- ── Cupones ─────────────────────────────────────────────
INSERT INTO cupones (codigo, descripcion, porcentaje, activo, vence_en) VALUES
  ('BIENVENIDA', '10% off en tu primera compra', 0.1000, 1, NULL),
  ('JARDIN5', '5% off de prueba', 0.0500, 1, NULL);

-- Dirección guardada del cliente demo (se usa para completar el checkout)
UPDATE usuarios SET dni = '30111222', calle = 'Av. Mate de Luna', altura = '1850', codigo_postal = '4000',
       ciudad = 'San Miguel de Tucumán', provincia = 'Tucumán'
WHERE email = 'demo@tienda.com';

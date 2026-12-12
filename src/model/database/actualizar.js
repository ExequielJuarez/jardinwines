// Pone al día una base creada con una versión anterior del proyecto,
// sin borrar datos: crea las tablas nuevas y agrega las columnas que
// falten (lo mismo que hacen los archivos de database/migraciones).
// Se ejecuta solo al arrancar la app.
const db = require("./models");
const slug = require("../../helpers/slug");

const { DataTypes } = db.Sequelize;

const COLUMNAS = {
  pedidos: {
    pago_estado: {
      type: DataTypes.ENUM("pendiente", "aprobado", "rechazado", "reembolsado"),
      allowNull: false,
      defaultValue: "pendiente",
      despues: async (qi) =>
        qi.sequelize.query(
          "UPDATE pedidos SET pago_estado = 'aprobado', pagado_en = creado_en WHERE estado IN ('pagado', 'enviado', 'entregado')"
        ),
    },
    pago_id: { type: DataTypes.STRING(40) },
    pago_detalle: { type: DataTypes.STRING(120) },
    pagado_en: { type: DataTypes.DATE },
  },
  productos: {
    talles: { type: DataTypes.STRING(80) },
    precio_mayor: { type: DataTypes.DECIMAL(12, 2) },
    descuento: { type: DataTypes.TINYINT.UNSIGNED, allowNull: false, defaultValue: 0 },
    // Partidas limitadas: vinos de producción chica (página /partidas-limitadas)
    limitada: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    // Ingreso: lo marca el admin y sale en la sección "Ingresos" del inicio
    ingreso: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    // Promo por cantidad: "2x50" (2da al 50%) o "3x2"
    oferta: { type: DataTypes.STRING(8) },
  },
  pedido_items: {
    talle: { type: DataTypes.STRING(10) },
  },
  usuarios: {
    dni: { type: DataTypes.STRING(8) },
    calle: { type: DataTypes.STRING(90) },
    altura: { type: DataTypes.STRING(10) },
    piso: { type: DataTypes.STRING(20) },
    codigo_postal: { type: DataTypes.CHAR(4) },
    ciudad: { type: DataTypes.STRING(80) },
    provincia: { type: DataTypes.STRING(60) },
  },
};

module.exports = async function actualizarBase() {
  const qi = db.sequelize.getQueryInterface();

  // Tablas nuevas
  await db.ContenidoInicio.sync();
  const tablas = (await qi.showAllTables()).map((t) => (typeof t === "string" ? t : t.tableName));
  if (!tablas.includes("producto_colores")) {
    await qi.sequelize.query(`
      CREATE TABLE producto_colores (
        producto_id  INT UNSIGNED      NOT NULL,
        color_id     SMALLINT UNSIGNED NOT NULL,
        orden        SMALLINT UNSIGNED NOT NULL DEFAULT 0,
        PRIMARY KEY (producto_id, color_id),
        KEY idx_producto_colores_color (color_id),
        CONSTRAINT fk_pcolores_producto FOREIGN KEY (producto_id) REFERENCES productos (id)
          ON UPDATE CASCADE ON DELETE CASCADE,
        CONSTRAINT fk_pcolores_color FOREIGN KEY (color_id) REFERENCES colores (id)
          ON UPDATE CASCADE ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
    // Cada producto arranca con el color que ya tenía
    await qi.sequelize.query("INSERT IGNORE INTO producto_colores (producto_id, color_id, orden) SELECT id, color_id, 0 FROM productos");
    console.log("   + tabla producto_colores (varios colores por producto)");
  }

  // Columnas nuevas (pagado_en se agrega antes de usarla en el UPDATE)
  const pendientes = [];
  for (const [tabla, columnas] of Object.entries(COLUMNAS)) {
    const existentes = await qi.describeTable(tabla);
    for (const [columna, { despues, ...definicion }] of Object.entries(columnas)) {
      if (existentes[columna]) continue;
      await qi.addColumn(tabla, columna, definicion);
      console.log(`   + columna ${tabla}.${columna}`);
      if (despues) pendientes.push(despues);
    }
  }
  for (const tarea of pendientes) await tarea(qi);

  // Categorías con slug (URLs /categoria/remeras) y subcategorías
  const columnasCategoria = await qi.describeTable("categorias");
  if (!columnasCategoria.slug) {
    await qi.addColumn("categorias", "slug", { type: DataTypes.STRING(60), allowNull: true });
    const [filas] = await qi.sequelize.query("SELECT id, nombre FROM categorias");
    const usados = new Set();
    for (const f of filas) {
      let s = slug(f.nombre) || `categoria-${f.id}`;
      while (usados.has(s)) s = `${s}-${f.id}`;
      usados.add(s);
      await qi.sequelize.query("UPDATE categorias SET slug = ? WHERE id = ?", { replacements: [s, f.id] });
    }
    await qi.sequelize.query("ALTER TABLE categorias MODIFY slug VARCHAR(60) NOT NULL, ADD UNIQUE KEY uq_categorias_slug (slug)");
    console.log("   + columna categorias.slug");
  }
  if (!tablas.includes("subcategorias")) {
    await qi.sequelize.query(`
      CREATE TABLE subcategorias (
        id            SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
        categoria_id  SMALLINT UNSIGNED NOT NULL,
        nombre        VARCHAR(40)       NOT NULL,
        slug          VARCHAR(40)       NOT NULL,
        orden         SMALLINT UNSIGNED NOT NULL DEFAULT 0,
        PRIMARY KEY (id),
        UNIQUE KEY uq_subcategorias_slug (categoria_id, slug),
        CONSTRAINT fk_subcategorias_categoria FOREIGN KEY (categoria_id) REFERENCES categorias (id)
          ON UPDATE CASCADE ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
    console.log("   + tabla subcategorias");
  }
  const columnasProducto = await qi.describeTable("productos");
  if (!columnasProducto.subcategoria_id) {
    await qi.sequelize.query(`
      ALTER TABLE productos
        ADD COLUMN subcategoria_id SMALLINT UNSIGNED NULL AFTER categoria_id,
        ADD KEY idx_productos_subcategoria (subcategoria_id),
        ADD CONSTRAINT fk_productos_subcategoria FOREIGN KEY (subcategoria_id) REFERENCES subcategorias (id)
          ON UPDATE CASCADE ON DELETE SET NULL`);
    console.log("   + columna productos.subcategoria_id");
  }

  // Botón de arrepentimiento
  if (!tablas.includes("arrepentimientos")) {
    await qi.sequelize.query(`CREATE TABLE IF NOT EXISTS arrepentimientos (
  id             INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  codigo         VARCHAR(20)   NOT NULL COMMENT 'código que recibe el cliente, ej: ARR-7K2Q9M',
  usuario_id     INT UNSIGNED  NULL,
  pedido_id      INT UNSIGNED  NULL COMMENT 'el pedido, si el número y el email coinciden',
  numero_pedido  VARCHAR(20)   NOT NULL COMMENT 'el número que escribió el cliente',
  nombre         VARCHAR(90)   NOT NULL,
  email          VARCHAR(120)  NOT NULL,
  telefono       VARCHAR(20)   NULL,
  motivo         VARCHAR(500)  NULL,
  estado         ENUM('recibida', 'resuelta') NOT NULL DEFAULT 'recibida',
  resuelta_en    DATETIME      NULL,
  creado_en      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_arrepentimientos_codigo (codigo),
  KEY idx_arrepentimientos_estado (estado, creado_en)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
    console.log("   + tabla arrepentimientos");
  }

  // Rol superadmin (bases anteriores solo tenían cliente y admin)
  const { rol } = await qi.describeTable("usuarios");
  if (rol && !/superadmin/i.test(rol.type)) {
    await qi.sequelize.query(
      "ALTER TABLE usuarios MODIFY rol ENUM('cliente', 'admin', 'superadmin') NOT NULL DEFAULT 'cliente'"
    );
    console.log("   + rol superadmin en usuarios");
  }

  // Categoría "Catas": ahí se cargan desde el panel las catas y eventos (como productos),
  // y el botón "Reservar catas" de la portada lleva a esa página
  const [[cata]] = await qi.sequelize.query("SELECT id FROM categorias WHERE slug = 'catas'");
  if (!cata) {
    const [[{ ultimo }]] = await qi.sequelize.query("SELECT COALESCE(MAX(orden), 0) AS ultimo FROM categorias");
    await qi.sequelize.query("INSERT INTO categorias (nombre, slug, orden) VALUES ('Catas', 'catas', ?)", { replacements: [ultimo + 1] });
    console.log("   + categoría Catas");
  }

  // Categoría "Promos": un producto cargado en esta categoría sale en "Promos de la semana"
  // del inicio y en el botón Promos del menú. Va en el menú justo después de Boxes de regalo.
  const [[promos]] = await qi.sequelize.query("SELECT id FROM categorias WHERE slug = 'promos' OR nombre = 'Promos'");
  if (!promos) {
    const [[boxes]] = await qi.sequelize.query("SELECT orden FROM categorias WHERE slug = 'boxes-de-regalo'");
    const [[{ ultimo }]] = await qi.sequelize.query("SELECT COALESCE(MAX(orden), 0) AS ultimo FROM categorias");
    const lugar = boxes ? boxes.orden + 1 : ultimo + 1;
    await qi.sequelize.query("UPDATE categorias SET orden = orden + 1 WHERE orden >= ?", { replacements: [lugar] });
    await qi.sequelize.query("INSERT INTO categorias (nombre, slug, orden) VALUES ('Promos', 'promos', ?)", { replacements: [lugar] });
    console.log("   + categoría Promos");
  }

  // Club Wines: suscripciones desde /club (se ven en Panel → Club)
  if (!tablas.includes("club_suscripciones")) {
    await qi.sequelize.query(`CREATE TABLE club_suscripciones (
  id             INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  usuario_id     INT UNSIGNED  NULL COMMENT 'si se suscribió con la sesión iniciada',
  nombre         VARCHAR(40)   NOT NULL,
  apellido       VARCHAR(40)   NOT NULL,
  dni            VARCHAR(8)    NOT NULL,
  direccion      VARCHAR(160)  NOT NULL,
  estado         ENUM('pendiente', 'activa', 'baja') NOT NULL DEFAULT 'pendiente' COMMENT 'pendiente = todavía sin pago',
  creado_en      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizado_en DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_club_dni (dni),
  KEY idx_club_estado (estado, creado_en)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`.replace("CREATE TABLE", "CREATE TABLE IF NOT EXISTS"));
    console.log("   + tabla club_suscripciones");
  }

  // Catas (Panel → Catas): datos de cada cata; la entrada es un producto de la categoría Catas
  if (!tablas.includes("catas")) {
    await qi.sequelize.query(`CREATE TABLE catas (
  id           INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  producto_id  INT UNSIGNED  NOT NULL COMMENT 'la entrada que se vende: nombre, precio, foto y cupos (stock)',
  fecha        DATE          NOT NULL,
  hora         CHAR(5)       NOT NULL COMMENT 'HH:MM',
  sommelier    VARCHAR(80)   NULL,
  bodegas      VARCHAR(200)  NULL,
  creado_en    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizado_en DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_catas_producto (producto_id),
  KEY idx_catas_fecha (fecha),
  CONSTRAINT fk_catas_producto FOREIGN KEY (producto_id) REFERENCES productos (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`.replace("CREATE TABLE", "CREATE TABLE IF NOT EXISTS"));
    console.log("   + tabla catas");
  }

  // Reservas de catas (formulario "Reservar mi lugar", aviso por WhatsApp)
  if (!tablas.includes("cata_reservas")) {
    await qi.sequelize.query(`CREATE TABLE cata_reservas (
  id          INT UNSIGNED      NOT NULL AUTO_INCREMENT,
  cata_id     INT UNSIGNED      NOT NULL,
  nombre      VARCHAR(40)       NOT NULL,
  apellido    VARCHAR(40)       NOT NULL,
  dni         VARCHAR(8)        NOT NULL,
  whatsapp    VARCHAR(20)       NOT NULL,
  lugares     TINYINT UNSIGNED  NOT NULL DEFAULT 1,
  estado      ENUM('confirmada', 'cancelada') NOT NULL DEFAULT 'confirmada',
  creado_en   DATETIME          NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizado_en DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_reservas_cata (cata_id, estado),
  CONSTRAINT fk_reservas_cata FOREIGN KEY (cata_id) REFERENCES catas (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`.replace("CREATE TABLE", "CREATE TABLE IF NOT EXISTS"));
    console.log("   + tabla cata_reservas");
  }

  // Reservas de catas: estado "pendiente" (la reserva queda pendiente hasta que el admin la confirma)
  const { estado: estadoReserva } = await qi.describeTable("cata_reservas");
  if (estadoReserva && !/pendiente/i.test(estadoReserva.type)) {
    await qi.sequelize.query("ALTER TABLE cata_reservas MODIFY estado ENUM('pendiente', 'confirmada', 'cancelada') NOT NULL DEFAULT 'pendiente'");
    console.log("   + estado pendiente en cata_reservas");
  }

  // catas.cupos: límite total (antes solo existía el stock de la entrada)
  const columnasCatas = await qi.describeTable("catas");
  if (!columnasCatas.cupos) {
    await qi.addColumn("catas", "cupos", { type: DataTypes.SMALLINT.UNSIGNED, allowNull: false, defaultValue: 0 });
    await qi.sequelize.query(`UPDATE catas c JOIN productos p ON p.id = c.producto_id
      SET c.cupos = p.stock + COALESCE((SELECT SUM(r.lugares) FROM cata_reservas r WHERE r.cata_id = c.id AND r.estado = 'confirmada'), 0)`);
    console.log("   + columna catas.cupos");
  }

  // Notificaciones: tipos nuevos (reservas de catas, socios del club y arrepentimientos)
  const { tipo: tipoNotif } = await qi.describeTable("notificaciones");
  if (tipoNotif && !/reserva/i.test(tipoNotif.type)) {
    await qi.sequelize.query("ALTER TABLE notificaciones MODIFY tipo ENUM('pedido', 'stock', 'reserva', 'club', 'arrepentimiento') NOT NULL DEFAULT 'pedido'");
    console.log("   + tipos nuevos en notificaciones");
  }

  // Club Wines: la suscripción dura un mes; vence_en = hasta cuándo está pagada
  const columnasClub = await qi.describeTable("club_suscripciones");
  if (!columnasClub.vence_en) {
    await qi.addColumn("club_suscripciones", "vence_en", { type: DataTypes.DATEONLY, allowNull: true });
    // Las que ya estaban activas: un mes desde que se anotaron
    await qi.sequelize.query("UPDATE club_suscripciones SET vence_en = DATE_ADD(DATE(creado_en), INTERVAL 1 MONTH) WHERE estado = 'activa'");
    console.log("   + columna club_suscripciones.vence_en");
  }

  // Club Wines: el formulario ahora es igual al de Google (mail, celular, preferencias y plan)
  const colsClub = await qi.describeTable("club_suscripciones");
  const nuevasClub = {
    email: DataTypes.STRING(120),
    celular: DataTypes.STRING(30),
    horario_entrega: DataTypes.STRING(120),
    nacimiento: DataTypes.DATEONLY,
    instagram: DataTypes.STRING(60),
    tipos_vino: DataTypes.STRING(80),
    fichas: DataTypes.STRING(2),
    eleccion: DataTypes.STRING(10),
    experiencia: DataTypes.STRING(15),
    plan: DataTypes.STRING(20),
  };
  for (const [col, type] of Object.entries(nuevasClub)) {
    if (!colsClub[col]) {
      await qi.addColumn("club_suscripciones", col, { type, allowNull: true });
      console.log(`   + columna club_suscripciones.${col}`);
    }
  }
  if (!/80/.test(colsClub.nombre.type)) {
    // "Nombre y apellido" va en un solo campo; apellido y DNI pasan a ser opcionales
    await qi.sequelize.query("ALTER TABLE club_suscripciones MODIFY nombre VARCHAR(80) NOT NULL, MODIFY apellido VARCHAR(40) NULL, MODIFY dni VARCHAR(8) NULL");
    await qi.sequelize.query("UPDATE club_suscripciones SET nombre = CONCAT(nombre, ' ', apellido), apellido = NULL WHERE apellido IS NOT NULL AND apellido <> ''");
    console.log("   ~ club_suscripciones: nombre y apellido juntos");
  }

  // Ruta del Vino de Altura: novedades y actividades que se publican desde el panel
  if (!tablas.includes("publicaciones")) {
    await qi.sequelize.query(`CREATE TABLE IF NOT EXISTS publicaciones (
  id             INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  tipo           ENUM('novedad', 'actividad') NOT NULL DEFAULT 'novedad',
  titulo         VARCHAR(120)  NOT NULL,
  slug           VARCHAR(140)  NOT NULL,
  resumen        VARCHAR(400)  NULL,
  contenido      TEXT          NULL COMMENT 'párrafos separados por una línea en blanco',
  imagen         VARCHAR(255)  NULL,
  fecha          DATE          NULL COMMENT 'actividades: el día del evento',
  hora           CHAR(5)       NULL,
  lugar          VARCHAR(120)  NULL,
  publicada      TINYINT(1)    NOT NULL DEFAULT 1,
  creado_en      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizado_en DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_publicaciones_slug (slug),
  KEY idx_publicaciones (publicada, tipo, creado_en)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
    console.log("   + tabla publicaciones (Ruta del Vino)");
  }

  // Publicaciones con formato completo: etiquetas, chips, datos, ficha y cuadro de contacto
  const colsPub = await qi.describeTable("publicaciones");
  const nuevasPub = {
    categoria: { type: DataTypes.STRING(60) },
    copete: { type: DataTypes.STRING(300) },
    texto_foto: { type: DataTypes.STRING(140) },
    chips: { type: DataTypes.TEXT },
    datos: { type: DataTypes.TEXT },
    ficha_titulo: { type: DataTypes.STRING(80) },
    ficha: { type: DataTypes.TEXT },
    cta_titulo: { type: DataTypes.STRING(80) },
    cta_texto: { type: DataTypes.STRING(255) },
  };
  for (const [col, def] of Object.entries(nuevasPub)) {
    if (!colsPub[col]) {
      await qi.addColumn("publicaciones", col, { ...def, allowNull: true });
      console.log(`   + columna publicaciones.${col}`);
    }
  }
  // El resumen de la tarjeta pasó de 255 a 400 letras
  if (colsPub.resumen && /(255)/.test(colsPub.resumen.type)) {
    await qi.changeColumn("publicaciones", "resumen", { type: DataTypes.STRING(400), allowNull: true });
    console.log("   ~ publicaciones.resumen ahora admite 400 letras");
  }

  // Ventas en el local: los pedidos pueden pagarse en efectivo
  const colsPed = await qi.describeTable("pedidos");
  if (colsPed.medio_pago && !/efectivo/.test(colsPed.medio_pago.type)) {
    await qi.changeColumn("pedidos", "medio_pago", { type: DataTypes.ENUM("tarjeta", "transferencia", "efectivo"), allowNull: false, defaultValue: "tarjeta" });
    console.log("   ~ pedidos.medio_pago admite efectivo");
  }
  // Compras por transferencia: el cliente adjunta el comprobante al confirmar
  if (!colsPed.comprobante) {
    await qi.addColumn("pedidos", "comprobante", { type: DataTypes.STRING(120), allowNull: true });
    console.log("   + columna pedidos.comprobante");
  }
  if (!colsPed.origen) {
    await qi.addColumn("pedidos", "origen", { type: DataTypes.ENUM("web", "local"), allowNull: false, defaultValue: "web" });
    console.log("   + columna pedidos.origen");
  }

  // Visitas por día (resumen del panel)
  await qi.sequelize.query(`CREATE TABLE IF NOT EXISTS visitas (
  fecha    DATE         NOT NULL PRIMARY KEY,
  personas INT UNSIGNED NOT NULL DEFAULT 0,
  paginas  INT UNSIGNED NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  // Visitas por hora (hora de Argentina, 0 a 23)
  await qi.sequelize.query(`CREATE TABLE IF NOT EXISTS visitas_hora (
  fecha    DATE             NOT NULL,
  hora     TINYINT UNSIGNED NOT NULL,
  personas INT UNSIGNED     NOT NULL DEFAULT 0,
  paginas  INT UNSIGNED     NOT NULL DEFAULT 0,
  PRIMARY KEY (fecha, hora)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
};

module.exports = (sequelize, DataTypes) => {
  const Producto = sequelize.define(
    "Producto",
    {
      id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
      nombre: { type: DataTypes.STRING(150), allowNull: false },
      categoriaId: { type: DataTypes.SMALLINT.UNSIGNED, allowNull: false },
      subcategoriaId: { type: DataTypes.SMALLINT.UNSIGNED, allowNull: true },
      colorId: { type: DataTypes.SMALLINT.UNSIGNED, allowNull: false },
      precio: { type: DataTypes.DECIMAL(12, 2), allowNull: false, validate: { min: 0.01 } },
      // Precio por caja: se aplica a todo el pedido desde 6 botellas (iguales o surtidas)
      precioMayor: { type: DataTypes.DECIMAL(12, 2), allowNull: true, field: "precio_mayor" },
      // Descuento en % (0 = sin descuento). Se aplica al precio por unidad y al precio por caja
      descuento: { type: DataTypes.TINYINT.UNSIGNED, allowNull: false, defaultValue: 0 },
      // Partida limitada: vino de producción chica (sale en /partidas-limitadas)
      limitada: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      // Ingreso: lo marca el admin; sale en la sección "Ingresos" del inicio
      ingreso: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      // Promo: lo marca el admin; sale en "Promos de la semana" del inicio y en /promos
      promo: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      costo: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0, validate: { min: 0 } },
      stock: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
      talles: DataTypes.STRING(80), // "S,M,L,XL" (vacío: prenda sin talle, ej. una gorra)
      etiqueta: DataTypes.STRING(24),
      resumen: DataTypes.STRING(255),
      descripcion: DataTypes.TEXT, // párrafos separados por una línea en blanco
      destacados: DataTypes.TEXT, // un punto por línea
    },
    { tableName: "productos" }
  );

  Producto.associate = (db) => {
    Producto.belongsTo(db.Categoria, { as: "categoria", foreignKey: "categoriaId" });
    Producto.belongsTo(db.Subcategoria, { as: "subcategoria", foreignKey: "subcategoriaId" });
    Producto.belongsTo(db.Color, { as: "color", foreignKey: "colorId" });
    // Todos los colores en los que se vende (el principal es colorId)
    Producto.belongsToMany(db.Color, {
      as: "colores",
      through: db.ProductoColor,
      foreignKey: "productoId",
      otherKey: "colorId",
    });
    Producto.hasMany(db.Especificacion, { as: "especificaciones", foreignKey: "productoId" });
    Producto.hasMany(db.ProductoImagen, { as: "imagenes", foreignKey: "productoId" });
    Producto.hasMany(db.PedidoItem, { as: "ventas", foreignKey: "productoId" });
    Producto.belongsToMany(db.Usuario, {
      as: "guardadoPor",
      through: db.Favorito,
      foreignKey: "productoId",
      otherKey: "usuarioId",
    });
  };

  return Producto;
};

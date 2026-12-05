// Catas (Panel → Catas). Los datos propios de la cata van acá; la entrada que se
// vende es un producto de la categoría "Catas" (nombre, precio, foto y cupos = stock).
module.exports = (sequelize, DataTypes) => {
  const Cata = sequelize.define(
    "Cata",
    {
      id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
      productoId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, unique: true },
      fecha: { type: DataTypes.DATEONLY, allowNull: false },
      hora: { type: DataTypes.STRING(5), allowNull: false },
      sommelier: DataTypes.STRING(80),
      bodegas: DataTypes.STRING(200),
      cupos: { type: DataTypes.SMALLINT.UNSIGNED, allowNull: false, defaultValue: 0 }, // límite total
    },
    { tableName: "catas" }
  );

  Cata.associate = (db) => {
    Cata.belongsTo(db.Producto, { as: "producto", foreignKey: "productoId" });
  };

  return Cata;
};

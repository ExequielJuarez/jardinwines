// Reservas de catas (formulario "Reservar mi lugar"). Cada reserva confirmada
// descuenta sus lugares de los cupos de la cata; al cancelarla se devuelven.
module.exports = (sequelize, DataTypes) => {
  const CataReserva = sequelize.define(
    "CataReserva",
    {
      id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
      cataId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
      nombre: { type: DataTypes.STRING(40), allowNull: false },
      apellido: { type: DataTypes.STRING(40), allowNull: false },
      dni: { type: DataTypes.STRING(8), allowNull: false },
      whatsapp: { type: DataTypes.STRING(20), allowNull: false },
      lugares: { type: DataTypes.TINYINT.UNSIGNED, allowNull: false, defaultValue: 1 },
      // pendiente: recién hecha desde la web (ya ocupa sus lugares) · confirmada: la confirmó el admin
      estado: { type: DataTypes.ENUM("pendiente", "confirmada", "cancelada"), allowNull: false, defaultValue: "pendiente" },
    },
    { tableName: "cata_reservas" }
  );

  CataReserva.associate = (db) => {
    CataReserva.belongsTo(db.Cata, { as: "cata", foreignKey: "cataId" });
  };

  return CataReserva;
};

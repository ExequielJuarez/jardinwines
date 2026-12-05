// Suscripciones al Club Wines (formulario público /club).
// estado: pendiente (todavía sin pago) · activa · baja
module.exports = (sequelize, DataTypes) => {
  const ClubSuscripcion = sequelize.define(
    "ClubSuscripcion",
    {
      id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
      usuarioId: DataTypes.INTEGER.UNSIGNED,
      nombre: { type: DataTypes.STRING(40), allowNull: false },
      apellido: { type: DataTypes.STRING(40), allowNull: false },
      dni: { type: DataTypes.STRING(8), allowNull: false, unique: true },
      direccion: { type: DataTypes.STRING(160), allowNull: false },
      estado: { type: DataTypes.ENUM("pendiente", "activa", "baja"), allowNull: false, defaultValue: "pendiente" },
    },
    { tableName: "club_suscripciones" }
  );
  return ClubSuscripcion;
};

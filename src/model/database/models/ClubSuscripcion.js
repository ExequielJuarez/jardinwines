// Suscripciones al Club Wines (formulario público /club, igual al formulario de Google).
// estado: pendiente (todavía sin pago) · activa · baja
// vence_en: hasta qué día está pagada (dura un mes; el panel avisa cuándo renovar)
module.exports = (sequelize, DataTypes) => {
  const ClubSuscripcion = sequelize.define(
    "ClubSuscripcion",
    {
      id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
      usuarioId: DataTypes.INTEGER.UNSIGNED,
      // Nombre y apellido juntos (como en el formulario); apellido y dni quedan de las inscripciones viejas
      nombre: { type: DataTypes.STRING(80), allowNull: false },
      apellido: DataTypes.STRING(40),
      dni: DataTypes.STRING(8),
      email: DataTypes.STRING(120),
      celular: DataTypes.STRING(30),
      direccion: { type: DataTypes.STRING(160), allowNull: false },
      horarioEntrega: { type: DataTypes.STRING(120), field: "horario_entrega" },
      nacimiento: DataTypes.DATEONLY,
      instagram: DataTypes.STRING(60),
      tiposVino: { type: DataTypes.STRING(80), field: "tipos_vino" }, // "Tintos, Blancos"
      fichas: DataTypes.STRING(2), // SI / NO
      eleccion: DataTypes.STRING(10), // elegir / sorpresa
      experiencia: DataTypes.STRING(15), // principiante / intermedio / avanzado
      plan: DataTypes.STRING(20), // starter-2 … premium-6 · gratuita
      estado: { type: DataTypes.ENUM("pendiente", "activa", "baja"), allowNull: false, defaultValue: "pendiente" },
      venceEn: { type: DataTypes.DATEONLY, field: "vence_en" },
    },
    { tableName: "club_suscripciones" }
  );
  return ClubSuscripcion;
};

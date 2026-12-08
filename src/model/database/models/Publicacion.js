// Ruta del Vino de Altura (Panel → Ruta del Vino): novedades y actividades.
// tipo: novedad (una noticia) · actividad (tiene fecha, hora y lugar)
module.exports = (sequelize, DataTypes) => {
  const Publicacion = sequelize.define(
    "Publicacion",
    {
      id: { type: DataTypes.INTEGER.UNSIGNED, primaryKey: true, autoIncrement: true },
      tipo: { type: DataTypes.ENUM("novedad", "actividad"), allowNull: false, defaultValue: "novedad" },
      titulo: { type: DataTypes.STRING(120), allowNull: false },
      slug: { type: DataTypes.STRING(140), allowNull: false, unique: true },
      resumen: DataTypes.STRING(400),
      contenido: DataTypes.TEXT, // párrafos separados por una línea en blanco
      imagen: DataTypes.STRING(255),
      fecha: DataTypes.DATEONLY,
      hora: DataTypes.STRING(5),
      lugar: DataTypes.STRING(120),
      categoria: DataTypes.STRING(60), // "Salida enoturística", "Cultura del vino"
      copete: DataTypes.STRING(300), // bajada de la cabecera de la página
      textoFoto: { type: DataTypes.STRING(140), field: "texto_foto" }, // sobre la foto
      chips: DataTypes.TEXT, // uno por línea
      datos: DataTypes.TEXT, // "Etiqueta: valor" por línea (recuadro de la tarjeta)
      fichaTitulo: { type: DataTypes.STRING(80), field: "ficha_titulo" },
      ficha: DataTypes.TEXT, // "Etiqueta: valor" por línea (columna de la página)
      ctaTitulo: { type: DataTypes.STRING(80), field: "cta_titulo" },
      ctaTexto: { type: DataTypes.STRING(255), field: "cta_texto" },
      publicada: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    },
    { tableName: "publicaciones" }
  );
  return Publicacion;
};

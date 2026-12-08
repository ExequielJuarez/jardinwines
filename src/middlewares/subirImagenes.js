// Subida de las fotos de un producto con multer (campo "imagenes", varias a la vez).
// Guarda en public/img/productos con nombres únicos. Acepta cualquier foto (JPG, PNG, WEBP, HEIC,
// GIF, AVIF…) de hasta 25 MB c/u: después se achica y se pasa a WEBP (helpers/optimizarImagen).
const path = require("path");
const crypto = require("crypto");
const multer = require("multer");
const { MAX_IMAGENES } = require("../services/productoService");

const { MAX_MB, optimizarTodos } = require("../helpers/optimizarImagen");

const subir = multer({
  storage: multer.diskStorage({
    destination: path.join(__dirname, "../../public/img/productos"),
    filename: (req, file, cb) => cb(null, `producto-${Date.now()}-${crypto.randomBytes(4).toString("hex")}.tmp`),
  }),
  limits: { fileSize: MAX_MB * 1024 * 1024, files: MAX_IMAGENES },
  fileFilter: (req, file, cb) => {
    if (/^image\//.test(file.mimetype)) return cb(null, true);
    const error = new Error("tipo");
    error.code = "TIPO_INVALIDO";
    cb(error);
  },
}).array("imagenes", MAX_IMAGENES);

const MENSAJES = {
  LIMIT_FILE_SIZE: `Cada imagen puede pesar hasta ${MAX_MB} MB`,
  LIMIT_FILE_COUNT: `Podés subir hasta ${MAX_IMAGENES} imágenes`,
  LIMIT_UNEXPECTED_FILE: `Podés subir hasta ${MAX_IMAGENES} imágenes`,
  TIPO_INVALIDO: "Lo que subiste no es una imagen",
};

// Envuelve multer para que un error de archivo se muestre como error del formulario
module.exports = (req, res, next) => {
  subir(req, res, async (err) => {
    if (err) req.errorImagen = MENSAJES[err.code] || "No se pudieron subir las imágenes";
    const { archivos, fallaron } = await optimizarTodos(req.files || []);
    req.files = archivos;
    if (fallaron && !req.errorImagen) req.errorImagen = "No pudimos leer una de las fotos. Probá con otra (JPG o PNG).";
    next();
  });
};

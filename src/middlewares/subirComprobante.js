// Subida del comprobante de transferencia al confirmar la compra (campo "comprobante").
// Se guarda en privado/comprobantes, FUERA de public: tiene datos bancarios del cliente,
// así que no se puede abrir con un link; solo lo ve el admin desde el panel.
// Acepta cualquier foto o un PDF de hasta 25 MB. Las fotos se achican y pasan a WEBP.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const multer = require("multer");

const CARPETA = path.join(__dirname, "../../privado/comprobantes");
fs.mkdirSync(CARPETA, { recursive: true });

const { optimizar } = require("../helpers/optimizarImagen");

const subir = multer({
  storage: multer.diskStorage({
    destination: CARPETA,
    filename: (req, file, cb) => cb(null, `comprobante-${Date.now()}-${crypto.randomBytes(6).toString("hex")}${file.mimetype === "application/pdf" ? ".pdf" : ".tmp"}`),
  }),
  limits: { fileSize: 25 * 1024 * 1024, files: 1, fields: 20 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === "application/pdf" || file.mimetype.startsWith("image/")) return cb(null, true);
    const error = new Error("tipo");
    error.code = "TIPO_INVALIDO";
    cb(error);
  },
}).single("comprobante");

const MENSAJES = {
  LIMIT_FILE_SIZE: "El comprobante puede pesar hasta 25 MB",
  TIPO_INVALIDO: "El comprobante tiene que ser una foto o un PDF",
};

// Envuelve multer: un error de archivo se muestra en el formulario (req.errorComprobante)
module.exports = (req, res, next) => {
  subir(req, res, async (err) => {
    if (err) req.errorComprobante = MENSAJES[err.code] || "No se pudo subir el comprobante, probá de nuevo";
    if (req.file && req.file.mimetype !== "application/pdf") {
      req.file = await optimizar(req.file);
      if (!req.file && !req.errorComprobante) req.errorComprobante = "No pudimos leer esa foto. Probá con una captura en JPG o PNG.";
    }
    next();
  });
};

module.exports.CARPETA = CARPETA;
// Ruta del archivo en disco a partir del nombre guardado en el pedido (sin dejar salir de la carpeta)
module.exports.rutaDe = (nombre) => {
  if (!nombre || !/^comprobante-[\w-]+\.(jpg|png|webp|pdf)$/.test(nombre)) return null;
  const ruta = path.join(CARPETA, nombre);
  return fs.existsSync(ruta) ? ruta : null;
};
// Borra un comprobante subido que no llegó a guardarse en un pedido
module.exports.descartar = (file) => file && fs.unlink(file.path, () => {});

const { body } = require("express-validator");
const { emailDeLogin } = require("../helpers/adminFijo");

module.exports = [
  // Se puede escribir el email o el usuario "admin"
  body("email").trim().toLowerCase().customSanitizer(emailDeLogin).isEmail().withMessage("Ingresá tu email o usuario"),
  body("password").notEmpty().withMessage("Ingresá tu contraseña"),
];

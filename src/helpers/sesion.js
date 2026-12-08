// Inicio de sesión compartido por el login con contraseña, con código por
// email y con Google.
const favoritoService = require("../services/favoritoService");

// Única entrada al panel (no se publica en ningún enlace de la tienda)
const RUTA_LOGIN = "/sesion/admin";

const RECORDAR_MS = 30 * 24 * 60 * 60 * 1000;

// Solo permitimos volver a rutas internas (evita redirecciones a otros sitios)
function destinoSeguro(url) {
  // "/\otro-sitio.com" los navegadores lo leen como "//otro-sitio.com": también se rechaza
  return typeof url === "string" && url.startsWith("/") && !url.startsWith("//") && !url.includes("\\") && !/[\r\n]/.test(url) ? url : "/";
}

// Crea una sesión nueva (evita fijación de sesión) conservando carrito y checkout;
// los favoritos de invitado pasan a la cuenta. "extra" se suma a la sesión nueva.
function iniciarSesion(req, res, usuario, { recordar = false, volver = "/", mensaje, extra = {} } = {}) {
  const { carrito, checkout, favoritos } = req.session;
  req.session.regenerate(async (err) => {
    if (err) {
      req.session.flash = "No pudimos iniciar sesión, probá de nuevo.";
      return res.redirect(RUTA_LOGIN);
    }
    Object.assign(req.session, { carrito, checkout, favoritos, usuarioLogueado: usuario, ...extra });
    try {
      await favoritoService.pasarACuenta(req.session, usuario.id);
    } catch (error) {
      console.error("No se pudieron pasar los favoritos a la cuenta:", error.message);
    }
    if (recordar) req.session.cookie.maxAge = RECORDAR_MS;
    req.session.flash = mensaje || `¡Hola, ${usuario.nombre}! Iniciaste sesión.`;
    req.session.save(() => res.redirect(destinoSeguro(volver)));
  });
}

module.exports = { RUTA_LOGIN, destinoSeguro, iniciarSesion };

// Solo para usuarios que iniciaron sesión (Mi cuenta).
// Sin sesión: "página no encontrada" (los clientes no tienen cuenta).
module.exports = (req, res, next) => {
  if (!req.session.usuarioLogueado) return require("../helpers/noEncontrado")(req, res);
  next();
};

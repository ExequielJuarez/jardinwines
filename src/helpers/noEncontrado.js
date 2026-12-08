// Respuesta de "página no encontrada" (la misma para una dirección que no existe y para
// el panel sin sesión: así nadie descubre que /admin existe ni dónde está el login).
module.exports = function noEncontrado(req, res) {
  if (req.accepts(["html", "json"]) === "json") return res.status(404).json({ ok: false, mensaje: "No encontrado" });
  res.status(404).render("error-cuenta", {
    titulo: "Página no encontrada",
    estilo: "error-cuenta",
    mensaje: "La página que buscás no existe o cambió de lugar.",
    general: true,
  });
};

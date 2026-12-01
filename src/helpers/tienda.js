// Datos de la tienda que salen en las páginas legales, el pie de página y el
// comprobante. Se completan en el .env (ver .env.example). Los vacíos no se muestran.
function limpiarWhatsapp(numero) {
  const digitos = String(numero || "").replace(/\D/g, "");
  return digitos ? `https://wa.me/${digitos}` : "";
}

// Link de Google Maps de una dirección
const linkMapa = (direccion) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(direccion)}`;

module.exports = function datosTienda() {
  const e = process.env;
  // Sucursales (se editan en src/data/sucursales.js)
  const sucursales = require("../data/sucursales").map((s) => ({ ...s, mapa: s.mapa || linkMapa(s.direccion) }));
  return {
    sucursales,
    nombre: "Jardín Wines",
    usuario: "@jardinwinestuc",
    razonSocial: e.TIENDA_RAZON_SOCIAL || "",
    cuit: e.TIENDA_CUIT || "",
    direccion: e.TIENDA_DIRECCION || "Junín 12, San Miguel de Tucumán",
    telefono: e.TIENDA_TELEFONO || "",
    email: e.TIENDA_EMAIL || "",
    whatsapp: limpiarWhatsapp(e.TIENDA_WHATSAPP || "5493812113386"),
    instagram: e.TIENDA_INSTAGRAM || "https://www.instagram.com/jardinwinestuc/",
    mapa: e.TIENDA_MAPA_URL || sucursales[0].mapa,
    horarios: e.TIENDA_HORARIOS || "Lunes a sábado · consultá horarios por WhatsApp",
    facebook: e.TIENDA_FACEBOOK || "",
    tiktok: e.TIENDA_TIKTOK || "",
    // Link del formulario 960 "Data fiscal" que da ARCA (ex AFIP)
    dataFiscal: e.TIENDA_DATA_FISCAL_URL || "",
    web: (e.APP_URL || "").replace(/^https?:\/\//, "").replace(/\/$/, ""),
  };
};

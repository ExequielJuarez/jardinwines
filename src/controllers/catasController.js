// Catas (tienda): página /catas y reserva de lugares.
// POST /catas/:id/reservar (JSON): guarda la reserva, descuenta los cupos y devuelve
// el link de WhatsApp con el mensaje listo para enviar a la vinoteca.
const cataService = require("../services/cataService");
const datosTienda = require("../helpers/tienda");
const notificaciones = require("../services/notificacionService");

const MAX_POR_HORA = 6;
const MAX_LUGARES = 10;
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

const fechaLarga = (f) => {
  const d = new Date(String(f).slice(0, 10) + "T12:00:00");
  return `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`;
};

function leer(body) {
  const d = {
    nombre: String(body.nombre || "").trim().replace(/\s+/g, " "),
    apellido: String(body.apellido || "").trim().replace(/\s+/g, " "),
    dni: String(body.dni || "").replace(/\D/g, ""),
    whatsapp: String(body.whatsapp || "").replace(/[^\d+]/g, ""),
    lugares: Number(body.lugares || 1),
  };
  const e = {};
  if (d.nombre.length < 2 || d.nombre.length > 40) e.nombre = "Ingresá tu nombre";
  if (d.apellido.length < 2 || d.apellido.length > 40) e.apellido = "Ingresá tu apellido";
  if (!/^\d{7,8}$/.test(d.dni)) e.dni = "Ingresá tu DNI (7 u 8 números, sin puntos)";
  const digitos = d.whatsapp.replace(/\D/g, "");
  if (digitos.length < 8 || digitos.length > 15) e.whatsapp = "Ingresá tu número de WhatsApp con código de área";
  if (!Number.isInteger(d.lugares) || d.lugares < 1 || d.lugares > MAX_LUGARES) e.lugares = `Elegí de 1 a ${MAX_LUGARES} lugares`;
  return { datos: d, errores: e };
}

module.exports = {
  async ver(req, res) {
    const catas = await cataService.listar({ soloProximas: true });
    res.render("catas", { titulo: "Catas y degustaciones", estilo: "catas", navActivo: "catas", catas, MAX_LUGARES });
  },

  async reservar(req, res) {
    const { datos, errores } = leer(req.body);
    if (Object.keys(errores).length) return res.status(422).json({ ok: false, errores, mensaje: "Revisá los datos marcados" });

    // Freno contra envíos repetidos desde la misma sesión
    const ahora = Date.now();
    req.session.reservasCatas = (req.session.reservasCatas || []).filter((t) => ahora - t < 60 * 60 * 1000);
    if (req.session.reservasCatas.length >= MAX_POR_HORA) {
      return res.status(429).json({ ok: false, mensaje: "Ya hiciste varias reservas. Si necesitás otra, escribinos por WhatsApp." });
    }

    const r = await cataService.reservar(Number(req.params.id) || 0, datos);
    if (r.error) {
      const mensajes = {
        noExiste: "Esa cata ya no está disponible.",
        pasada: "Esa cata ya pasó.",
        agotada: "¡Uy! Se agotaron los lugares de esta cata.",
        sinLugar: `Solo ${r.quedan === 1 ? "queda 1 lugar" : `quedan ${r.quedan} lugares`}. Elegí menos lugares.`,
      };
      return res.status(409).json({ ok: false, mensaje: mensajes[r.error] || "No se pudo reservar.", agotada: r.error === "agotada" });
    }
    req.session.reservasCatas.push(ahora);
    notificaciones.nuevaReserva(r.reserva, r.cata); // aviso en vivo en el panel

    // Mensaje para la vinoteca por WhatsApp
    const { reserva, cata } = r;
    const texto = [
      `¡Hola Jardín Wines! Quiero confirmar mi reserva #${reserva.id} 🍷`,
      ``,
      `Cata: ${cata.titulo}`,
      `Fecha: ${fechaLarga(cata.fecha)}, ${cata.hora} hs`,
      `Lugares: ${reserva.lugares}`,
      ``,
      `Nombre: ${reserva.nombre} ${reserva.apellido}`,
      `DNI: ${reserva.dni}`,
      `WhatsApp: ${reserva.whatsapp}`,
    ].join("\n");
    const tienda = datosTienda();
    const whatsapp = tienda.whatsapp ? `${tienda.whatsapp}?text=${encodeURIComponent(texto)}` : "";

    res.status(201).json({ ok: true, reserva: { id: reserva.id, lugares: reserva.lugares }, whatsapp, agotada: cata.agotada });
  },
};

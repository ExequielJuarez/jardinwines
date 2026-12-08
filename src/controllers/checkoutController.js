const { validationResult } = require("express-validator");
const carrito = require("../services/carritoService");
const pedidos = require("../services/pedidoService");
const notificaciones = require("../services/notificacionService");
const pagos = require("../services/pagoService");
const usuarios = require("../services/usuarioService");
const provincias = require("../data/provincias");
const comprobantes = require("../middlewares/subirComprobante");

// Por ahora la tienda cobra SOLO por transferencia: el cliente transfiere, adjunta el
// comprobante y el pedido queda "pendiente" hasta que el negocio lo marca pagado o cancelado.
// Para volver a ofrecer tarjeta (Mercado Pago): PAGO_CON_TARJETA=si en el .env
const soloTransferencia = () => process.env.PAGO_CON_TARJETA !== "si" || pagos.modo() === "desactivado";

function renderPago(res, { resumen, datos, errorComprobante = null, status = 200 }) {
  res.status(status).render("checkout-pago", {
    titulo: "Pago",
    estilo: ["checkout-datos", "checkout-pago"],
    resumen,
    datos,
    modoPago: soloTransferencia() ? "desactivado" : pagos.modo(),
    pagoDePrueba: pagos.esTokenDePrueba(),
    venceHoras: pagos.venceHoras(),
    transferencia: pagos.datosTransferencia(),
    errorComprobante,
  });
}

const CAMPOS = [
  "email", "nombre", "apellido", "telefono", "dni",
  "entrega", "calle", "numero", "piso", "codigoPostal", "ciudad", "provincia", "notas",
  "facturacion", "cuit", "razonSocial", "newsletter",
];

async function datosIniciales(req, resumen) {
  const guardados = req.session.checkout?.datos || {};
  // Si inició sesión, completamos con los datos de su cuenta (Mis datos)
  const u = req.session.usuarioLogueado;
  const p = u ? await usuarios.perfil(u.id) : null;
  const deCuenta = p
    ? {
        email: p.email, nombre: p.nombre, apellido: p.apellido, telefono: p.telefono || "", dni: p.dni,
        calle: p.calle, numero: p.numero, piso: p.piso, ciudad: p.ciudad, provincia: p.provincia,
        ...(p.codigoPostal ? { codigoPostal: p.codigoPostal } : {}),
      }
    : {};
  return {
    entrega: resumen.entrega,
    facturacion: "consumidor",
    codigoPostal: resumen.codigoPostal || "",
    provincia: "",
    ...deCuenta,
    ...guardados,
  };
}

// Los pedidos que se hicieron en esta sesión se pueden ver sin cuenta
function recordarPedido(req, numero) {
  req.session.pedidosRecientes = [numero, ...(req.session.pedidosRecientes || [])].slice(0, 10);
}

function render(res, { req, resumen, datos, errores = {}, status = 200 }) {
  res.status(status).render("checkout-datos", {
    titulo: "Tus datos",
    estilo: "checkout-datos",
    resumen,
    datos,
    errores,
    provincias,
  });
}

module.exports = {
  async ver(req, res) {
    const resumen = await carrito.resumen(req.session);
    if (!resumen.items.length) return res.redirect("/carrito");
    render(res, { req, resumen, datos: await datosIniciales(req, resumen) });
  },

  async guardar(req, res) {
    const resumen = await carrito.resumen(req.session);
    if (!resumen.items.length) return res.redirect("/carrito");

    // Solo guardamos los campos conocidos del formulario
    const datos = Object.fromEntries(CAMPOS.map((c) => [c, req.body[c] ?? ""]));
    datos.newsletter = Boolean(req.body.newsletter);

    const resultado = validationResult(req);
    if (!resultado.isEmpty()) {
      return render(res, { req, resumen, datos, errores: resultado.mapped(), status: 422 });
    }

    // La entrega y el código postal también impactan en el costo del envío
    carrito.fijarEntrega(req.session, datos.entrega);
    if (datos.entrega === "domicilio") carrito.fijarCodigoPostal(req.session, datos.codigoPostal);

    req.session.checkout = { datos };
    // Con sesión iniciada, la primera vez queda guardada la dirección en la cuenta
    const u = req.session.usuarioLogueado;
    if (u) await usuarios.guardarDireccionSiFalta(u.id, datos).catch((e) => console.error("No se guardó la dirección:", e.message));
    res.redirect("/checkout/pago");
  },

  // Paso 3: elegir cómo pagar
  async verPago(req, res) {
    const resumen = await carrito.resumen(req.session);
    const datos = req.session.checkout?.datos;
    if (!resumen.items.length) return res.redirect("/carrito");
    if (!datos) return res.redirect("/checkout/datos");
    // Solo transferencia (ver soloTransferencia): el total ya muestra el descuento por transferir
    if (soloTransferencia() && resumen.medioPago !== "transferencia") {
      carrito.fijarMedioPago(req.session, "transferencia");
      return res.redirect("/checkout/pago");
    }
    renderPago(res, { resumen, datos });
  },

  // Crea el pedido (descuenta el stock y vacía el carrito) y lo manda a pagar:
  // con tarjeta → Mercado Pago; con transferencia → página con los datos
  async confirmar(req, res) {
    if (["tarjeta", "transferencia"].includes(req.body.medio)) carrito.fijarMedioPago(req.session, req.body.medio);
    if (soloTransferencia()) carrito.fijarMedioPago(req.session, "transferencia");
    const resumen = await carrito.resumen(req.session);
    const datos = req.session.checkout?.datos;
    if (!resumen.items.length || !datos) {
      comprobantes.descartar(req.file);
      return res.redirect(resumen.items.length ? "/checkout/datos" : "/carrito");
    }

    // Por transferencia el comprobante es obligatorio
    if (resumen.medioPago === "transferencia" && (req.errorComprobante || !req.file)) {
      comprobantes.descartar(req.file);
      return renderPago(res, {
        resumen, datos, status: 422,
        errorComprobante: req.errorComprobante || "Adjuntá el comprobante de la transferencia para confirmar la compra",
      });
    }

    let pedido;
    try {
      pedido = await pedidos.crearDesdeCarrito(resumen, { ...datos, comprobante: req.file?.filename || null }, req.session.usuarioLogueado);
    } catch (error) {
      comprobantes.descartar(req.file);
      if (!error.sinStock) throw error;
      req.session.flash = `${error.message}. Revisá tu carrito.`;
      return res.redirect("/carrito");
    }

    // Aviso a los admins (si falla, la compra igual queda hecha)
    notificaciones.nuevoPedido(pedido).catch((e) => console.error("No se pudo notificar la compra:", e.message));
    carrito.vaciar(req.session);
    delete req.session.checkout;
    recordarPedido(req, pedido.numero);

    if (pedido.medioPago === "transferencia") {
      req.session.flash = `¡Gracias! Recibimos tu pedido #${pedido.numero} y el comprobante. Te avisamos cuando confirmemos el pago.`;
      return res.redirect(`/pedido/${pedido.numero}`);
    }

    try {
      res.redirect(await pagos.iniciar(pedido));
    } catch (error) {
      console.error(`No se pudo iniciar el pago del pedido #${pedido.numero}:`, error.message);
      req.session.flash = "Tu pedido quedó guardado, pero no pudimos conectar con Mercado Pago. Probá pagar de nuevo en un momento.";
      res.redirect(`/pedido/${pedido.numero}`);
    }
  },

  recordarPedido,
};

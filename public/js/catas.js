// Página /catas: formulario de reserva.
// "Reservar mi lugar" abre el formulario; al enviarlo se guarda la reserva (descuenta cupos)
// y se abre WhatsApp con el mensaje listo para la vinoteca.
(() => {
  const modal = document.getElementById("reserva");
  if (!modal) return;
  const form = document.getElementById("reservaForm");
  const listo = modal.querySelector("[data-r-listo]");
  const error = modal.querySelector("[data-r-error]");
  const enviar = form.querySelector(".reserva__enviar");
  let cataId = null;
  let botonOrigen = null;

  const limpiarErrores = () => {
    error.hidden = true;
    modal.querySelectorAll("[data-error]").forEach((e) => (e.textContent = ""));
    form.querySelectorAll(".con-error").forEach((e) => e.classList.remove("con-error"));
  };

  const abrir = (btn) => {
    cataId = btn.dataset.reservar;
    botonOrigen = btn;
    modal.querySelector("[data-r-titulo]").textContent = btn.dataset.titulo;
    modal.querySelector("[data-r-cuando]").textContent = btn.dataset.cuando;
    modal.querySelector("[data-r-precio]").textContent = btn.dataset.precio;
    limpiarErrores();
    form.hidden = false;
    listo.hidden = true;
    modal.hidden = false;
    document.documentElement.classList.add("reserva-abierta");
    setTimeout(() => form.nombre.focus(), 50);
  };

  const cerrar = () => {
    modal.hidden = true;
    document.documentElement.classList.remove("reserva-abierta");
    botonOrigen?.focus();
  };

  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-reservar]");
    if (btn && !btn.disabled) { e.preventDefault(); abrir(btn); return; }
    if (e.target.closest("[data-cerrar-reserva]")) cerrar();
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !modal.hidden) cerrar(); });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    limpiarErrores();
    enviar.disabled = true;
    const datos = Object.fromEntries(new FormData(form));
    let r;
    try {
      r = await fetch(`/catas/${cataId}/reservar`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(datos),
      }).then((x) => x.json());
    } catch (err) {
      r = { ok: false, mensaje: "No pudimos conectarnos. Probá de nuevo." };
    }
    enviar.disabled = false;

    if (!r.ok) {
      Object.entries(r.errores || {}).forEach(([campo, msg]) => {
        const e = modal.querySelector(`[data-error="${campo}"]`);
        if (e) e.textContent = msg;
        form.elements[campo]?.classList.add("con-error");
      });
      error.textContent = r.mensaje || "No se pudo reservar.";
      error.hidden = false;
      if (r.agotada && botonOrigen) { botonOrigen.disabled = true; botonOrigen.textContent = "Agotada"; }
      return;
    }

    // Reserva guardada: se abre WhatsApp con el mensaje
    const lugares = r.reserva.lugares;
    modal.querySelector("[data-r-lugares]").textContent = `${lugares} ${lugares === 1 ? "lugar" : "lugares"}`;
    const linkWsp = modal.querySelector("[data-r-wsp]");
    linkWsp.href = r.whatsapp || "#";
    linkWsp.hidden = !r.whatsapp;
    form.reset();
    form.hidden = true;
    listo.hidden = false;
    if (r.agotada && botonOrigen) {
      botonOrigen.disabled = true;
      botonOrigen.textContent = "Agotada";
      botonOrigen.closest(".cata-card")?.querySelector(".cata-card__cupos")?.replaceChildren("Agotada");
    }
    if (r.whatsapp) window.open(r.whatsapp, "_blank", "noopener");
  });

  // Viniendo del inicio con "Reservar mi lugar" (/catas?reservar=ID): se abre el formulario de esa cata
  const pedida = new URLSearchParams(location.search).get("reservar");
  const boton = pedida && document.querySelector(`[data-reservar="${CSS.escape(pedida)}"]`);
  if (boton && !boton.disabled) {
    boton.closest(".cata-card")?.scrollIntoView({ block: "center" });
    abrir(boton);
  }
})();

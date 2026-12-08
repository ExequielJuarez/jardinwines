// Ruta del Vino: filtra las publicaciones del listado (Todas / Actividades / Novedades)
(() => {
  const botones = document.querySelectorAll(".ruta-filtro");
  const tarjetas = document.querySelectorAll(".ruta-card[data-tipo]");
  botones.forEach((b) =>
    b.addEventListener("click", () => {
      const filtro = b.dataset.filtro;
      botones.forEach((o) => {
        o.classList.toggle("is-activo", o === b);
        o.setAttribute("aria-pressed", String(o === b));
      });
      tarjetas.forEach((t) => { t.hidden = filtro !== "todas" && t.dataset.tipo !== filtro; });
    })
  );
})();

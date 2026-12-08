// Buscadores del panel en tiempo real (Productos, Pedidos, Club).
// <form data-vivo> : al escribir o cambiar un filtro, pide la misma página con esos filtros
// y reemplaza solo las zonas marcadas con data-vivo-zona (por id), sin recargar.
// La lista de la página conserva sus eventos porque se reemplaza el contenido, no el elemento.
(() => {
  const form = document.querySelector("form[data-vivo]");
  if (!form) return;
  let espera;
  let pedido; // AbortController del pedido en curso (si se escribe rápido, se cancela el anterior)

  async function actualizar() {
    const params = new URLSearchParams(new FormData(form));
    for (const [k, v] of [...params]) if (!v) params.delete(k); // URL prolija: sin filtros vacíos
    const url = `${location.pathname}${params.toString() ? "?" + params : ""}`;

    pedido?.abort();
    pedido = new AbortController();
    document.body.classList.add("adm-buscando");
    try {
      const r = await fetch(url, { headers: { Accept: "text/html" }, signal: pedido.signal });
      if (r.redirected || !r.ok) return location.assign(url); // sesión vencida u otro problema: carga normal
      const doc = new DOMParser().parseFromString(await r.text(), "text/html");
      document.querySelectorAll("[data-vivo-zona]").forEach((zona) => {
        const nueva = doc.getElementById(zona.id);
        if (nueva) zona.innerHTML = nueva.innerHTML;
      });
      history.replaceState(null, "", url);
    } catch (error) {
      if (error.name !== "AbortError") location.assign(url);
    } finally {
      document.body.classList.remove("adm-buscando");
    }
  }

  form.addEventListener("input", (e) => {
    if (e.target.type !== "search" && e.target.type !== "text") return;
    clearTimeout(espera);
    espera = setTimeout(actualizar, 250);
  });
  form.addEventListener("change", (e) => {
    if (e.target.tagName === "SELECT" || e.target.type === "date") actualizar();
  });
  // Botón "Limpiar fechas"
  form.addEventListener("click", (e) => {
    const b = e.target.closest("[data-limpiar-fechas]");
    if (!b) return;
    e.preventDefault();
    form.querySelectorAll('input[type="date"]').forEach((i) => (i.value = ""));
    actualizar();
  });
  // Enter busca al instante, sin recargar
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    clearTimeout(espera);
    actualizar();
  });
})();

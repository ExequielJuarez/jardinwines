// Panel admin: menú móvil, avisos, pedidos al servidor y campanita de notificaciones.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  let tT;
  function toast(mensaje, tipo) {
    const el = $("#toast");
    if (!el) return;
    el.textContent = mensaje;
    el.classList.toggle("toast--error", tipo === "error");
    el.classList.add("visible");
    clearTimeout(tT);
    tT = setTimeout(() => el.classList.remove("visible"), 3400);
  }
  async function pedir(url, { metodo = "GET", datos } = {}) {
    try {
      const r = await fetch(url, { method: metodo, headers: { Accept: "application/json", ...(datos ? { "Content-Type": "application/json" } : {}) }, body: datos ? JSON.stringify(datos) : undefined });
      const json = await r.json().catch(() => ({}));
      return { ok: r.ok && json.ok !== false, status: r.status, ...json };
    } catch {
      return { ok: false, mensaje: "No hay conexión. Probá de nuevo." };
    }
  }
  const peso = (n) => "$" + Math.round(n).toLocaleString("es-AR");
  const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  window.ADM = { $, $$, toast, pedir, peso, esc };

  const flash = $("#flash");
  if (flash) toast(flash.dataset.mensaje);
  document.body.classList.add("adm-body");

  // Menú lateral en el celular
  const alternar = (abrir) => { document.body.classList.toggle("adm-abierto", abrir); $("#admFondo").hidden = !abrir; };
  $("#admMenuBtn")?.addEventListener("click", () => alternar(true));
  $("#admFondo")?.addEventListener("click", () => alternar(false));

  // ── Notificaciones ───────────────────────────────────────
  const btn = $("#notifBtn");
  if (!btn) return;
  const panel = $("#notifPanel"), lista = $("#notifLista"), contador = $("#notifContador");
  let items = [];
  const hace = (f) => {
    const m = Math.round((Date.now() - new Date(f)) / 60000);
    return m < 1 ? "recién" : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} d`;
  };
  const pintar = (noLeidas) => {
    contador.textContent = noLeidas;
    contador.hidden = !noLeidas;
    lista.innerHTML = items.length
      ? items.map((n) => `<li class="notif__item ${n.leida ? "" : "nueva"}" data-id="${n.id}" data-url="${esc(n.url || "")}"><strong>${esc(n.titulo)}</strong><span>${esc(n.mensaje || "")}</span><small>${hace(n.fecha)}</small></li>`).join("")
      : '<li class="notif__vacio">Sin notificaciones</li>';
  };
  async function cargar() {
    const r = await pedir("/admin/notificaciones");
    if (r.ok) { items = r.notificaciones; pintar(r.noLeidas); }
  }
  btn.addEventListener("click", (e) => { e.stopPropagation(); panel.hidden = !panel.hidden; btn.setAttribute("aria-expanded", String(!panel.hidden)); });
  document.addEventListener("click", (e) => { if (!panel.hidden && !$("#notif").contains(e.target)) { panel.hidden = true; btn.setAttribute("aria-expanded", "false"); } });
  lista.addEventListener("click", async (e) => {
    const li = e.target.closest("[data-id]");
    if (!li) return;
    await pedir("/admin/notificaciones/leidas", { metodo: "POST", datos: { id: li.dataset.id } });
    if (li.dataset.url) location.href = li.dataset.url; else cargar();
  });
  $("#notifLeerTodas").addEventListener("click", async () => { await pedir("/admin/notificaciones/leidas", { metodo: "POST", datos: {} }); cargar(); });
  cargar();

  // ── Numeritos del menú (uno por sección) ─────────────────
  const tituloBase = document.title.replace(/^\(\d+\)\s*/, "");
  const ponerBadge = (seccion, n) => {
    const b = document.querySelector(`[data-badge="${seccion}"]`);
    if (!b) return;
    b.textContent = n;
    b.hidden = !n;
  };
  const sumarBadge = (seccion) => {
    const b = document.querySelector(`[data-badge="${seccion}"]`);
    if (!b) return;
    ponerBadge(seccion, (Number(b.textContent) || 0) + 1);
    b.classList.remove("salta"); void b.offsetWidth; b.classList.add("salta"); // pequeño rebote para que se note
  };
  const ponerTodos = (secciones = {}) => document.querySelectorAll("[data-badge]").forEach((b) => ponerBadge(b.dataset.badge, secciones[b.dataset.badge] || 0));
  // El título de la pestaña también avisa: "(3) Panel | Jardín Wines"
  const tituloConAvisos = (n) => { document.title = n ? `(${n}) ${tituloBase}` : tituloBase; };

  // Aviso en vivo (sin recargar): compras, reservas de catas, socios del club, arrepentimientos, stock
  // Si la conexión se corta (ej. se reinició el servidor) se vuelve a conectar sola
  const conectar = () => {
    const es = new EventSource("/admin/notificaciones/stream");
    es.onerror = () => {
      if (es.readyState === EventSource.CLOSED) setTimeout(() => { conectar(); cargar(); }, 15000);
    };
    es.addEventListener("hola", (e) => {
      const d = JSON.parse(e.data);
      ponerTodos(d.secciones);
      tituloConAvisos(d.noLeidas);
    });
    es.addEventListener("notificacion", (e) => {
      const n = JSON.parse(e.data);
      toast(n.titulo + (n.mensaje ? " · " + n.mensaje : ""));
      if (n.seccion) sumarBadge(n.seccion);
      cargar().then(() => tituloConAvisos(Number(contador.textContent) || 0));
    });
    es.addEventListener("leidas", (e) => {
      const d = JSON.parse(e.data || "{}");
      if (d.secciones) ponerTodos(d.secciones);
      tituloConAvisos(d.noLeidas || 0);
      cargar();
    });
    window.addEventListener("beforeunload", () => es.close());
  };
  if ("EventSource" in window) conectar();
})();

// Formularios que piden confirmación: <form data-confirmar="¿Seguro…?">.
// El texto va escapado en el atributo (nunca armado dentro de un onsubmit, que permitiría inyectar código).
document.addEventListener("submit", (e) => {
  const form = e.target.closest("form[data-confirmar]");
  if (form && !window.confirm(form.dataset.confirmar)) e.preventDefault();
}, true);

// Casillas de números (precio, stock, cupos…): la ruedita del mouse NO cambia el valor.
// Sin esto, al bajar la página con el cursor sobre un precio de 25000 quedaba 24999.
document.addEventListener("wheel", (e) => {
  if (e.target.matches?.('input[type="number"]') && document.activeElement === e.target) e.target.blur();
}, { passive: true });

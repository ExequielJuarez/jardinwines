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
  let ultimoId = null; // la notificación más nueva que ya conocemos (para avisar solo las nuevas)
  const vistasAhora = new Set(); // las que estaban sin ver al abrir la campanita: siguen con "NUEVO" mientras está abierta
  const hace = (f) => {
    const m = Math.round((Date.now() - new Date(f)) / 60000);
    return m < 1 ? "recién" : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} d`;
  };

  // ── Numeritos del menú (uno por sección) ─────────────────
  const tituloBase = document.title.replace(/^\(\d+\)\s*/, "");
  const ponerBadge = (seccion, n) => {
    const b = document.querySelector(`[data-badge="${seccion}"]`);
    if (!b) return;
    b.textContent = n;
    b.hidden = !n;
  };
  const rebotar = (el) => { if (!el) return; el.classList.remove("salta"); void el.offsetWidth; el.classList.add("salta"); };
  const ponerTodos = (secciones = {}) => document.querySelectorAll("[data-badge]").forEach((b) => ponerBadge(b.dataset.badge, secciones[b.dataset.badge] || 0));
  // El título de la pestaña también avisa: "(3) Panel | Jardín Wines"
  const tituloConAvisos = (n) => { document.title = n ? `(${n}) ${tituloBase}` : tituloBase; };

  const pintar = (noLeidas) => {
    contador.textContent = noLeidas;
    contador.hidden = !noLeidas;
    lista.innerHTML = items.length
      ? items.map((n) => {
          const nueva = !n.leida || vistasAhora.has(n.id);
          return `<li class="notif__item ${nueva ? "nueva" : ""}" data-id="${n.id}" data-url="${esc(n.url || "")}"><strong>${esc(n.titulo)}${nueva ? ' <em class="notif__nuevo">Nuevo</em>' : ""}</strong><span>${esc(n.mensaje || "")}</span><small>${hace(n.fecha)}</small></li>`;
        }).join("")
      : '<li class="notif__vacio">Sin notificaciones</li>';
  };

  // Trae las notificaciones; si hay alguna que no conocíamos, avisa (cartelito + rebote)
  let cargando = null;
  function cargar() {
    cargando ||= (async () => {
      const r = await pedir("/admin/notificaciones");
      if (!r.ok) return;
      const nuevas = ultimoId === null ? [] : r.notificaciones.filter((n) => n.id > ultimoId);
      ultimoId = Math.max(ultimoId || 0, ...r.notificaciones.map((n) => n.id));
      items = r.notificaciones;
      pintar(r.noLeidas);
      ponerTodos(r.secciones);
      tituloConAvisos(r.noLeidas);
      if (nuevas.length) {
        const n = nuevas[0];
        toast(n.titulo + (n.mensaje ? " · " + n.mensaje : "") + (nuevas.length > 1 ? ` (+${nuevas.length - 1})` : ""));
        rebotar(btn);
        nuevas.forEach((x) => rebotar(document.querySelector(`[data-badge="${x.seccion}"]`)));
      }
    })().finally(() => { cargando = null; });
    return cargando;
  }

  // Al abrir la campanita, las que no estaban vistas se marcan como vistas (pero se ven con "NUEVO" hasta cerrarla)
  const cerrar = () => {
    panel.hidden = true;
    btn.setAttribute("aria-expanded", "false");
    if (vistasAhora.size) { vistasAhora.clear(); pintar(Number(contador.textContent) || 0); }
  };
  btn.addEventListener("click", async (e) => {
    e.stopPropagation();
    if (!panel.hidden) return cerrar();
    panel.hidden = false;
    btn.setAttribute("aria-expanded", "true");
    const sinVer = items.filter((n) => !n.leida);
    if (sinVer.length) {
      sinVer.forEach((n) => vistasAhora.add(n.id));
      await pedir("/admin/notificaciones/leidas", { metodo: "POST", datos: {} });
      cargar();
    }
  });
  document.addEventListener("click", (e) => { if (!panel.hidden && !$("#notif").contains(e.target)) cerrar(); });
  lista.addEventListener("click", async (e) => {
    const li = e.target.closest("[data-id]");
    if (!li) return;
    await pedir("/admin/notificaciones/leidas", { metodo: "POST", datos: { id: li.dataset.id } });
    if (li.dataset.url) location.href = li.dataset.url; else cargar();
  });
  $("#notifLeerTodas").addEventListener("click", async () => { await pedir("/admin/notificaciones/leidas", { metodo: "POST", datos: {} }); cargar(); });
  cargar();

  // Aviso en vivo (sin recargar): compras, reservas de catas, socios del club, arrepentimientos, stock.
  // 1) Conexión en vivo con el servidor (llega al instante).
  // 2) Además se consulta cada 15 s y al volver a la pestaña, por si la conexión en vivo
  //    se corta o la bloquea algún proxy: así nunca hace falta recargar la página.
  const conectar = () => {
    const es = new EventSource("/admin/notificaciones/stream");
    es.onerror = () => {
      if (es.readyState === EventSource.CLOSED) setTimeout(conectar, 15000);
    };
    es.addEventListener("notificacion", () => cargar());
    es.addEventListener("leidas", () => cargar());
    window.addEventListener("beforeunload", () => es.close());
  };
  if ("EventSource" in window) conectar();
  setInterval(() => { if (!document.hidden) cargar(); }, 15000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) cargar(); });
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

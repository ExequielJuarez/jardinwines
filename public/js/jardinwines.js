// Jardín Wines: menú lateral de categorías (con "Ver todas"), tarjetas de
// categoría desplegables y botón "Agregar al carrito" de las tarjetas.
(() => {
  const { $, $$, toast, pedir, contadorCarrito } = window.TL;

  // ── Menú de categorías (panel en el celular) ─────────────
  const side = $("#jwSide");
  let fijo = 0;
  const abrirCats = (abrir) => {
    if (!side) return;
    const yaAbierto = document.body.classList.contains("cats-abiertas");
    if (abrir === yaAbierto) return;
    // Con el menú abierto la página de fondo queda fija (también en iPhone)
    const b = document.body.style;
    if (abrir) {
      fijo = scrollY;
      Object.assign(b, { position: "fixed", top: -fijo + "px", left: "0", right: "0" });
    } else {
      Object.assign(b, { position: "", top: "", left: "", right: "" });
      document.documentElement.style.scrollBehavior = "auto";
      scrollTo(0, fijo);
      document.documentElement.style.scrollBehavior = "";
    }
    document.body.classList.toggle("cats-abiertas", abrir);
    document.documentElement.classList.toggle("cats-abiertas", abrir);
    $$("[data-abrir-cats]").forEach((b) => b.setAttribute("aria-expanded", String(abrir)));
  };
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-abrir-cats]")) { e.preventDefault(); abrirCats(true); }
    else if (e.target.closest("[data-cerrar-cats]")) abrirCats(false);
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") abrirCats(false); });

  // "Ver todas las categorías" / "Mostrar todas las categorías"
  const desplegable = (boton, objetivo, clase) => {
    boton?.addEventListener("click", () => {
      const abierta = objetivo.classList.toggle(clase);
      boton.setAttribute("aria-expanded", String(abierta));
      boton.querySelector("[data-txt-mas]").hidden = abierta;
      boton.querySelector("[data-txt-menos]").hidden = !abierta;
      if (!abierta) boton.scrollIntoView({ block: "nearest", behavior: "smooth" });
    });
  };
  desplegable($("[data-ver-cats]"), $("#jwSideLista"), "abierta");
  desplegable($("[data-ver-tiles]"), $("#jwTiles"), "abierta");

  // ── Agregar al carrito desde las tarjetas ────────────────
  document.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-agregar]");
    if (!btn || btn.disabled) return;
    e.preventDefault();
    btn.disabled = true;
    const texto = btn.textContent;
    const r = await pedir("/carrito/agregar", { metodo: "POST", datos: { id: btn.dataset.agregar, cantidad: 1 } });
    btn.disabled = false;
    if (!r.ok) return toast(r.mensaje || "No se pudo agregar", "error");
    contadorCarrito(r.cantidad);
    btn.textContent = "✓ Agregado";
    setTimeout(() => (btn.textContent = texto), 1400);
    const falta = r.resumen.faltaMayorista;
    toast(falta ? `Agregado. Sumá ${falta} ${falta === 1 ? "botella" : "botellas"} más para precio por caja` : "¡Agregado! Ya tenés precio por caja");
  });
})();

// Alto real del header (para que el menú lateral y los filtros queden justo debajo)
(() => {
  const header = document.querySelector(".jw-header");
  if (!header) return;
  const medir = () => document.documentElement.style.setProperty("--alto-header", header.offsetHeight + "px");
  medir();
  addEventListener("resize", medir);
})();

// Barra azul de arriba: va rotando los mensajes
(() => {
  const barra = document.querySelector("[data-rotar]");
  if (!barra) return;
  const items = [...barra.children];
  if (items.length < 2) return;
  let i = 0;
  setInterval(() => {
    if (document.hidden) return;
    items[i].classList.remove("on");
    i = (i + 1) % items.length;
    items[i].classList.add("on");
  }, 3500);
})();

// Buscador: las sugerencias se cierran al hacer clic afuera o con Escape,
// y vuelven a aparecer al tocar el buscador o seguir escribiendo
(() => {
  const form = document.getElementById("busqueda");
  const input = document.getElementById("busquedaInput");
  const lista = document.getElementById("sugerencias");
  if (!form || !input || !lista) return;

  const cerrar = () => { lista.hidden = true; };
  const abrir = () => { if (input.value.trim().length >= 2) lista.hidden = false; };

  document.addEventListener("pointerdown", (e) => { if (!form.contains(e.target)) cerrar(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { cerrar(); input.blur(); } });
  input.addEventListener("focus", abrir);
  input.addEventListener("input", abrir);
})();

// Inicio en el celular: el buscador baja del header a arriba de los productos.
// Se mueve el mismo formulario (no se copia), así las sugerencias siguen funcionando.
(() => {
  const destino = document.getElementById("buscadorInicio");
  const form = document.getElementById("busqueda");
  if (!destino || !form) return;
  const lugarOriginal = form.parentElement;
  const siguiente = form.nextElementSibling;
  const celular = matchMedia("(max-width: 640px)");
  const ubicar = () => {
    if (celular.matches) { if (form.parentElement !== destino) destino.appendChild(form); }
    else if (form.parentElement !== lugarOriginal) lugarOriginal.insertBefore(form, siguiente);
    destino.hidden = !celular.matches;
    // El alto del header cambia (ya no tiene la fila del buscador)
    dispatchEvent(new Event("resize"));
  };
  celular.addEventListener("change", ubicar);
  ubicar();
})();

// Inicio: carrusel de "Promos de la semana". Las flechas avanzan de a una pantalla
// y se ocultan al llegar a un extremo. En el celular se desliza con el dedo.
(() => {
  document.querySelectorAll("[data-carrusel-prod]").forEach((carrusel) => {
    const pista = carrusel.querySelector("[data-prod-pista]");
    const ant = carrusel.querySelector("[data-prod-ant]");
    const sig = carrusel.querySelector("[data-prod-sig]");
    if (!pista || !ant || !sig) return;
    const actualizar = () => {
      const max = pista.scrollWidth - pista.clientWidth - 2;
      ant.hidden = pista.scrollLeft <= 2;
      sig.hidden = pista.scrollLeft >= max;
    };
    // Avanza (o retrocede) tantas tarjetas como entran en pantalla, alineando con una tarjeta
    const mover = (dir) => {
      const tarjetas = [...pista.children];
      if (!tarjetas.length) return;
      const inicio = (el) => el.offsetLeft - pista.offsetLeft;
      const ancho = tarjetas[1] ? inicio(tarjetas[1]) - inicio(tarjetas[0]) : tarjetas[0].offsetWidth;
      const visibles = Math.max(1, Math.round(pista.clientWidth / ancho));
      const actual = Math.round(pista.scrollLeft / ancho);
      const destino = Math.min(tarjetas.length - 1, Math.max(0, actual + dir * visibles));
      const max = pista.scrollWidth - pista.clientWidth;
      pista.scrollTo({ left: Math.min(max, inicio(tarjetas[destino]) - inicio(tarjetas[0])), behavior: "smooth" });
    };
    ant.addEventListener("click", () => mover(-1));
    sig.addEventListener("click", () => mover(1));
    pista.addEventListener("scroll", actualizar, { passive: true });
    addEventListener("resize", actualizar);
    actualizar();
  });
})();

// Inicio: carrusel "Nuestros locales" (pestañas, flechas, puntos, deslizar y pasa solo)
(() => {
  const raiz = document.querySelector("[data-locales]");
  if (!raiz) return;
  const total = raiz.querySelectorAll(".local-sec-car__slide").length;
  if (total < 2) return;
  let actual = 0;
  let reloj = null;
  const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;

  function mostrar(n) {
    actual = (n + total) % total;
    raiz.querySelectorAll("[data-local]").forEach((el) => {
      const activo = Number(el.dataset.local) === actual;
      el.hidden = !activo;
      if (activo) { el.classList.remove("local-sec-car--entra"); void el.offsetWidth; el.classList.add("local-sec-car--entra"); }
    });
    raiz.querySelectorAll(".local-sec-car__tab").forEach((b) => b.setAttribute("aria-selected", Number(b.dataset.localIr) === actual));
    raiz.querySelectorAll(".local-sec-car__punto").forEach((b) => b.setAttribute("aria-current", Number(b.dataset.localIr) === actual));
  }
  const parar = () => { clearInterval(reloj); reloj = null; };
  const arrancar = () => { if (!quieto && !reloj) reloj = setInterval(() => mostrar(actual + 1), 7000); };
  const ir = (n) => { parar(); mostrar(n); };

  raiz.querySelectorAll("[data-local-ir]").forEach((b) => b.addEventListener("click", () => ir(Number(b.dataset.localIr))));
  raiz.querySelector("[data-local-ant]")?.addEventListener("click", () => ir(actual - 1));
  raiz.querySelector("[data-local-sig]")?.addEventListener("click", () => ir(actual + 1));

  // Deslizar con el dedo sobre la foto
  const media = raiz.querySelector(".local-sec__media");
  let x0 = null;
  media.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  media.addEventListener("touchend", (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 40) ir(actual + (dx < 0 ? 1 : -1));
    x0 = null;
  });

  // Pasa solo mientras se ve en pantalla y nadie lo está tocando
  raiz.addEventListener("mouseenter", parar);
  raiz.addEventListener("mouseleave", arrancar);
  new IntersectionObserver(([e]) => (e.isIntersecting ? arrancar() : parar()), { threshold: 0.3 }).observe(raiz);
})();

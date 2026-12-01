// Carrusel de banners de la portada: automático, sin botones.
// Pasa al siguiente banner cada 6 s y vuelve al primero al llegar al final.
(() => {
  const carrusel = document.querySelector("[data-carrusel]");
  if (!carrusel) return;

  const pista = carrusel.querySelector("[data-pista]");
  const slides = [...pista.children];
  if (slides.length < 2) return;

  const INTERVALO = 6000;
  const sinMovimiento = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let actual = 0;
  let timer = null;

  const ir = (i) => {
    actual = (i + slides.length) % slides.length;
    pista.scrollTo({ left: slides[actual].offsetLeft, behavior: sinMovimiento ? "auto" : "smooth" });
  };

  const arrancar = () => {
    clearInterval(timer);
    timer = setInterval(() => ir(actual + 1), INTERVALO);
  };
  const frenar = () => clearInterval(timer);

  // Si la pestaña no está visible, se frena (y sigue al volver)
  document.addEventListener("visibilitychange", () => (document.hidden ? frenar() : arrancar()));
  addEventListener("resize", () => pista.scrollTo({ left: slides[actual].offsetLeft }));
  arrancar();
})();

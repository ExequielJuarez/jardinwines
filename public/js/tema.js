// Tema de colores: "Elegante" (negro carbón, el de siempre) o "Bordó" (el diseño anterior).
// Se carga en el <head> para aplicar el tema guardado antes de que se dibuje la página.
(() => {
  const CLAVE = "jw-tema";
  const raiz = document.documentElement;

  let guardado = null;
  try { guardado = localStorage.getItem(CLAVE); } catch (e) { /* sin almacenamiento: tema por defecto */ }
  if (guardado === "bordo") raiz.classList.add("tema-bordo");

  const actualizarBotones = () => {
    const bordo = raiz.classList.contains("tema-bordo");
    document.querySelectorAll("[data-tema]").forEach((b) => {
      b.setAttribute("aria-pressed", String(bordo));
      const nombre = b.querySelector("[data-tema-nombre]");
      if (nombre) nombre.textContent = bordo ? "Bordó" : "Elegante";
    });
    const color = document.querySelector('meta[name="theme-color"]');
    if (color) color.content = bordo ? "#7d1233" : "#1b1517";
  };

  document.addEventListener("DOMContentLoaded", actualizarBotones);
  document.addEventListener("click", (e) => {
    if (!e.target.closest("[data-tema]")) return;
    const bordo = raiz.classList.toggle("tema-bordo");
    try { localStorage.setItem(CLAVE, bordo ? "bordo" : "elegante"); } catch (err) { /* nada */ }
    actualizarBotones();
  });
})();

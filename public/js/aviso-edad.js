// Aviso de mayoría de edad (venta de bebidas alcohólicas).
// Se recuerda la respuesta en el navegador para no volver a preguntar.
(() => {
  const aviso = document.getElementById("avisoEdad");
  if (!aviso) return;
  const CLAVE = "jw-mayor-edad";

  let yaConfirmo = false;
  try { yaConfirmo = localStorage.getItem(CLAVE) === "si"; } catch (e) { /* sin almacenamiento: se pregunta igual */ }
  if (yaConfirmo) return;

  aviso.hidden = false;
  document.documentElement.classList.add("edad-abierta");

  aviso.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-edad]");
    if (!btn) return;
    if (btn.dataset.edad === "si") {
      try { localStorage.setItem(CLAVE, "si"); } catch (err) { /* nada */ }
      aviso.hidden = true;
      document.documentElement.classList.remove("edad-abierta");
    } else {
      aviso.querySelector("[data-edad-nota]").hidden = false;
    }
  });
})();

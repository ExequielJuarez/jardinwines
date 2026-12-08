// Resumen: "Stock para reponer" muestra de a 8 productos y el botón "Ver más" carga los siguientes.
(() => {
  const lista = document.getElementById("alertasStock");
  const boton = document.getElementById("alertasStockMas");
  if (!lista || !boton) return;
  const paso = Number(lista.dataset.paso) || 8;
  boton.addEventListener("click", () => {
    const ocultos = [...lista.querySelectorAll("li[hidden]")];
    ocultos.slice(0, paso).forEach((li) => (li.hidden = false));
    const quedan = ocultos.length - paso;
    if (quedan > 0) boton.textContent = `Ver más (${quedan})`;
    else boton.remove();
  });
})();

// Venta en el local: busca productos, arma la venta y la registra (descuenta el stock de la web).
(() => {
  const { $, pedir, toast, peso, esc } = window.ADM;
  const dialogo = $("#ventaLocal");
  const abrir = $("#abrirVentaLocal");
  if (!dialogo || !abrir) return;

  const form = $("#ventaLocalForm");
  const buscar = $("#ventaLocalBuscar");
  const resultados = $("#ventaLocalResultados");
  const cuerpo = $("#ventaLocalItems");
  const totalEl = $("#ventaLocalTotal");
  const guardar = $("#ventaLocalGuardar");
  let items = []; // { id, nombre, precio, stock, cantidad }
  let encontrados = [];
  let espera;

  function dibujar() {
    if (!items.length) {
      cuerpo.innerHTML = '<tr class="venta-local__vacio"><td colspan="5">Todavía no agregaste productos.</td></tr>';
    } else {
      cuerpo.innerHTML = items
        .map((i, n) => `<tr>
          <td>${esc(i.nombre)}<small>Stock: ${i.stock}</small></td>
          <td>${peso(i.precio)}</td>
          <td><input type="number" min="1" max="${i.stock}" value="${i.cantidad}" data-cant="${n}" aria-label="Cantidad de ${esc(i.nombre)}"></td>
          <td>${peso(i.precio * i.cantidad)}</td>
          <td><button type="button" class="venta-local__quitar" data-quitar="${n}" aria-label="Quitar ${esc(i.nombre)}">×</button></td>
        </tr>`)
        .join("");
    }
    totalEl.textContent = peso(items.reduce((a, i) => a + i.precio * i.cantidad, 0));
  }

  function limpiar() {
    items = [];
    form.reset();
    resultados.hidden = true;
    resultados.innerHTML = "";
    dibujar();
  }

  abrir.addEventListener("click", () => {
    limpiar();
    dialogo.showModal();
    buscar.focus();
  });
  dialogo.addEventListener("click", (e) => {
    if (e.target.closest("[data-cerrar]") || e.target === dialogo) dialogo.close();
  });

  // Buscador con una pequeña espera para no consultar en cada tecla
  buscar.addEventListener("input", () => {
    clearTimeout(espera);
    const q = buscar.value.trim();
    if (q.length < 2) { resultados.hidden = true; return; }
    espera = setTimeout(async () => {
      const r = await pedir(`/admin/pedidos/local/productos?q=${encodeURIComponent(q)}`);
      encontrados = r.productos || [];
      resultados.innerHTML = encontrados.length
        ? encontrados.map((p, n) => `<li><button type="button" data-elegir="${n}" ${p.stock < 1 ? "disabled" : ""}>
            <span>${esc(p.nombre)}</span><small>${peso(p.precio)} · ${p.stock < 1 ? "Sin stock" : "Stock " + p.stock}</small></button></li>`).join("")
        : '<li class="venta-local__nada">No se encontraron productos.</li>';
      resultados.hidden = false;
    }, 250);
  });
  // Enter en el buscador agrega el primer resultado en vez de enviar el formulario
  buscar.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    resultados.querySelector("[data-elegir]:not(:disabled)")?.click();
  });

  resultados.addEventListener("click", (e) => {
    const b = e.target.closest("[data-elegir]");
    if (!b) return;
    const p = encontrados[Number(b.dataset.elegir)];
    const ya = items.find((i) => i.id === p.id);
    if (ya) ya.cantidad = Math.min(ya.cantidad + 1, p.stock);
    else items.push({ ...p, cantidad: 1 });
    buscar.value = "";
    resultados.hidden = true;
    dibujar();
    buscar.focus();
  });

  cuerpo.addEventListener("input", (e) => {
    const inp = e.target.closest("[data-cant]");
    if (!inp) return;
    const i = items[Number(inp.dataset.cant)];
    i.cantidad = Math.max(1, Math.min(Number(inp.value) || 1, i.stock));
    const fila = inp.closest("tr");
    fila.children[3].textContent = peso(i.precio * i.cantidad);
    totalEl.textContent = peso(items.reduce((a, x) => a + x.precio * x.cantidad, 0));
  });
  cuerpo.addEventListener("change", (e) => { if (e.target.closest("[data-cant]")) dibujar(); });
  cuerpo.addEventListener("click", (e) => {
    const b = e.target.closest("[data-quitar]");
    if (!b) return;
    items.splice(Number(b.dataset.quitar), 1);
    dibujar();
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!items.length) { toast("Agregá al menos un producto", "error"); buscar.focus(); return; }
    const datos = Object.fromEntries(new FormData(form));
    guardar.disabled = true;
    const r = await pedir("/admin/pedidos/local", {
      metodo: "POST",
      datos: { ...datos, items: items.map((i) => ({ id: i.id, cantidad: i.cantidad })) },
    });
    guardar.disabled = false;
    if (!r.ok) { toast(r.mensaje || "No se pudo registrar la venta", "error"); return; }
    dialogo.close();
    toast(`Venta #${r.numero} registrada · ${r.unidades} u. descontadas del stock`);
    setTimeout(() => location.reload(), 900);
  });
})();

// Pago: datos para transferir (copiar), comprobante y evitar el doble clic al confirmar.
(() => {
  const form = document.getElementById("formPago");
  if (!form) return;
  const bloque = document.getElementById("bloqueTransferencia");
  const archivo = document.getElementById("comprobante");
  const nombre = document.getElementById("comprobanteNombre");

  // Si la tienda vuelve a ofrecer tarjeta: el bloque de transferencia solo se ve si se elige transferencia
  function segunMedio() {
    const medio = form.querySelector('input[name="medio"]:checked')?.value || "transferencia";
    const transferencia = medio === "transferencia";
    if (bloque) bloque.hidden = !transferencia;
    if (archivo) archivo.required = transferencia;
  }
  form.addEventListener("change", (e) => { if (e.target.name === "medio") segunMedio(); });
  segunMedio();

  // Nombre del archivo elegido (y aviso si es muy pesado antes de mandarlo)
  archivo?.addEventListener("change", () => {
    const f = archivo.files[0];
    if (f && f.size > 25 * 1024 * 1024) {
      archivo.value = "";
      nombre.textContent = "Ese archivo pesa más de 25 MB: elegí otro";
      return;
    }
    nombre.textContent = f ? `✓ ${f.name}` : "Elegí la captura o el PDF del comprobante";
  });

  // Copiar alias, CBU o total
  form.querySelectorAll("[data-copiar]").forEach((b) =>
    b.addEventListener("click", async () => {
      const valor = b.parentElement.querySelector("[data-copiar-valor]")?.dataset.copiarValor;
      if (!valor) return;
      try {
        await navigator.clipboard.writeText(valor);
        b.textContent = "¡Copiado!";
        setTimeout(() => (b.textContent = "Copiar"), 1600);
      } catch {
        /* sin permiso para copiar: no pasa nada */
      }
    })
  );

  form.addEventListener("submit", () => {
    const b = document.getElementById("btnConfirmar");
    b.classList.add("is-cargando");
    b.textContent = "Enviando…";
  });
})();

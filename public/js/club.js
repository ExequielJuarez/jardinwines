// Club Wines: al tocar un plan (tarjetas o membresía gratuita) se marca en el formulario y baja hasta él.
// "Todos" en tipos de vino desmarca el resto (y al revés).
(() => {
  const form = document.getElementById("suscribirse");
  document.querySelectorAll("a[data-plan]").forEach((a) =>
    a.addEventListener("click", (ev) => {
      const radio = document.querySelector(`input[name="plan"][value="${a.dataset.plan}"]`);
      if (!radio || !form) return;
      ev.preventDefault();
      radio.checked = true;
      form.scrollIntoView({ behavior: "smooth", block: "start" });
      history.replaceState(null, "", `?plan=${a.dataset.plan}#suscribirse`);
    })
  );

  const tipos = document.querySelectorAll('input[name="tiposVino"]');
  tipos.forEach((c) =>
    c.addEventListener("change", () => {
      if (!c.checked) return;
      tipos.forEach((o) => {
        if (c.value === "Todos" ? o !== c : o.value === "Todos") o.checked = false;
      });
    })
  );
})();

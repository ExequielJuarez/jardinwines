// Panel → Catas: vista previa de la foto elegida antes de guardar.
(() => {
  const input = document.getElementById("fotoCata");
  const vista = document.getElementById("fotoVista");
  if (!input || !vista) return;
  input.addEventListener("change", () => {
    const archivo = input.files[0];
    if (!archivo) return;
    if (!/^image\//.test(archivo.type)) { window.ADM?.toast?.("Elegí una foto", "error"); input.value = ""; return; }
    if (archivo.size > 25 * 1024 * 1024) { window.ADM?.toast?.("La foto pesa más de 25 MB", "error"); input.value = ""; return; }
    vista.src = URL.createObjectURL(archivo);
    vista.hidden = false;
  });
})();

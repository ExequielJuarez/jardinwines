// Panel → Catas: vista previa de la foto elegida antes de guardar.
(() => {
  const input = document.getElementById("fotoCata");
  const vista = document.getElementById("fotoVista");
  if (!input || !vista) return;
  input.addEventListener("change", () => {
    const archivo = input.files[0];
    if (!archivo) return;
    if (!/^image\/(jpeg|png|webp)$/.test(archivo.type)) { window.ADM?.toast?.("Solo JPG, PNG o WEBP", "error"); input.value = ""; return; }
    if (archivo.size > 2 * 1024 * 1024) { window.ADM?.toast?.("La foto pesa más de 2 MB", "error"); input.value = ""; return; }
    vista.src = URL.createObjectURL(archivo);
    vista.hidden = false;
  });
})();

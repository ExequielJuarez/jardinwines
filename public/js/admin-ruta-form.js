// Panel → Ruta del Vino: muestra "Día y lugar" solo para actividades y la vista previa de la foto.
(() => {
  const datosActividad = document.getElementById("datosActividad");
  const radios = document.querySelectorAll('input[name="tipo"]');
  const titulo = document.querySelector(".adm-titulo");
  const esNueva = !document.querySelector('form[action*="_method=PUT"]');
  const alternar = () => {
    const actividad = document.querySelector('input[name="tipo"]:checked')?.value === "actividad";
    if (datosActividad) datosActividad.hidden = !actividad;
    if (esNueva && titulo) titulo.textContent = actividad ? "Nueva actividad" : "Nueva novedad";
  };
  radios.forEach((r) => r.addEventListener("change", alternar));

  const input = document.getElementById("fotoRuta");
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

// Botones que agregan al texto un título, una negrita, un paso del itinerario, un ítem o un recuadro
(() => {
  const area = document.getElementById("f-contenido");
  if (!area) return;
  const MODELOS = {
    titulo: "\n## Título de la sección\n",
    negrita: "**texto en negrita**",
    paso: "\n07:30 | Título del paso | Detalle de lo que se hace\n",
    incluye: "\n- Algo que incluye\n",
    recuadro: "\n> Título del recuadro | Texto del recuadro\n",
  };
  document.querySelectorAll("[data-insertar]").forEach((b) =>
    b.addEventListener("click", () => {
      const t = MODELOS[b.dataset.insertar];
      const ini = area.selectionStart ?? area.value.length;
      const fin = area.selectionEnd ?? ini;
      // Negrita sobre lo seleccionado
      const nuevo = b.dataset.insertar === "negrita" && fin > ini ? `**${area.value.slice(ini, fin)}**` : t;
      area.setRangeText(nuevo, ini, fin, "end");
      area.focus();
    })
  );
})();

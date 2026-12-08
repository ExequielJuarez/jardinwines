// Club Wines: textos de la página /club y del banner del inicio, planes con precios
// y opciones del formulario de inscripción (las mismas del formulario de Google).
// Se editan acá.
module.exports = {
  titulo: "Club Wines",
  lema: "Tu manera de descubrir y disfrutar buenos vinos.",
  bajada: "Recibí cada mes una selección de vinos especialmente elegida por nuestro equipo. Elegí el plan y la cantidad de botellas que mejor se adapten a vos.",

  // "¿Qué incluye el Club Wines?" (banner): lo que incluyen las membresías mensuales
  incluye: [
    "Fichas técnicas y recomendaciones de maridaje",
    "10% de descuento en vinos",
    "Envío gratis de vinos seleccionados",
    "Degustaciones sin cargo y acceso a catas exclusivas",
    "Asesoramiento personalizado",
    "Sorteos y beneficios especiales para socios",
  ],

  // "Mucho más que una suscripción"
  comunidad: {
    titulo: "Mucho más que una suscripción",
    texto: [
      "En **Jardín Wines** creamos una **comunidad** para quienes disfrutan descubrir, compartir y aprender sobre el mundo del vino.",
      "Seleccionamos etiquetas clásicas, vinos de autor y propuestas de **bodegas boutique** para acercarte nuevas experiencias, con el acompañamiento de nuestro equipo.",
    ],
    foto: "/img/productos/ruta-vinos-altura.webp",
  },

  // "Elegí cómo ser parte": las dos membresías
  gratuita: {
    titulo: "Membresía gratuita",
    bajada: "Promociones, descuentos y beneficios exclusivos en bodegas seleccionadas.",
    nota: "Y muchas más. Consultanos por las bodegas y etiquetas vigentes.",
    pie: "Sin cuota mensual · Sin compromiso",
  },
  mensual: {
    titulo: "Membresía mensual",
    bajada: "Recibí cada mes una selección de vinos especialmente elegida por nuestro equipo.",
    pie: "Starter, Medium o Premium · 2, 4 o 6 botellas",
  },

  // "¿Cómo funciona?"
  pasos: [
    { titulo: "Elegí tu plan", texto: "Starter, Medium o Premium." },
    { titulo: "Seleccioná tu pack", texto: "Podés elegir 2, 4 o 6 botellas." },
    { titulo: "Recibí una nueva selección cada mes", texto: "Nosotros nos ocupamos de elegir las etiquetas para que siempre tengas algo nuevo por descubrir." },
  ],

  // Planes mensuales: precio por cantidad de botellas
  planes: [
    {
      id: "starter",
      nombre: "Starter",
      lema: "Para empezar a descubrir",
      bajada: "Una selección de vinos jóvenes, amables y variados.",
      texto: "Ideal para quienes están dando sus primeros pasos en el mundo del vino y quieren conocer nuevas cepas, explorar diferentes estilos y comenzar a reconocer sus aromas y sabores.",
      precios: { 2: 14900, 4: 24900, 6: 34900 },
    },
    {
      id: "medium",
      nombre: "Medium",
      lema: "Para disfrutar un paso más",
      bajada: "Una selección de vinos con mayor estructura, identidad y personalidad.",
      texto: "Pensada para quienes disfrutan tener siempre una buena botella lista para acompañar una comida, compartir un encuentro o convertir cualquier momento en una ocasión especial.",
      precios: { 2: 24900, 4: 39900, 6: 54900 },
      destacado: true,
    },
    {
      id: "premium",
      nombre: "Premium",
      lema: "Para quienes buscan algo diferente",
      bajada: "Una selección especial de vinos con paso por barrica.",
      texto: "Etiquetas elegidas para quienes buscan mayor carácter, complejidad y propuestas con identidad propia. Vinos Reserva & Gran Reserva, con paso por barrica.",
      precios: { 2: 34900, 4: 54900, 6: 74900 },
    },
  ],
  botellas: [2, 4, 6],

  // "¿Cómo recibís tus etiquetas?"
  entrega: {
    titulo: "¿Cómo recibís tus etiquetas?",
    texto: "En un **Box Exclusivo**, con la **ficha técnica** de cada vino y **envío directo** a tu casa.",
    foto: "/img/productos/ruta-salida-altura.webp",
  },

  // "¿No sabés qué plan elegir?"
  contacto: {
    titulo: "¿No sabés qué plan elegir?",
    texto: "Contanos qué vinos disfrutás y nuestro equipo te ayudará a encontrar la opción ideal para vos.",
    whatsapp: "381 4620621",
    instagram: "@jardinwinestuc",
    direccion: "Junín 12, San Miguel de Tucumán",
  },

  // Opciones del formulario (iguales al formulario de Google)
  form: {
    tiposVino: ["Todos", "Tintos", "Rosados", "Blancos", "Espumantes"],
    fichas: ["SI", "NO"],
    eleccion: { elegir: "Prefiero elegir", sorpresa: "Prefiero sorpresas" },
    experiencia: { principiante: "Principiante", intermedio: "Intermedio", avanzado: "Avanzado" },
  },
};

// Plan elegido: "starter-4" → { id, plan, botellas, precio, texto } · "gratuita" → membresía gratuita
module.exports.planPorCodigo = (codigo) => {
  const c = String(codigo || "");
  if (c === "gratuita") return { codigo: c, gratuita: true, texto: "Membresía gratuita", corto: "Gratuita", precio: 0 };
  const [id, n] = c.split("-");
  const plan = module.exports.planes.find((p) => p.id === id);
  const botellas = Number(n);
  if (!plan || !plan.precios[botellas]) return null;
  return { codigo: c, plan: plan.nombre, botellas, precio: plan.precios[botellas], texto: `${plan.nombre} · ${botellas} botellas`, corto: `${plan.nombre} ${botellas}` };
};

// Todos los códigos válidos, en el orden del formulario
module.exports.codigosPlan = () => [
  ...module.exports.planes.flatMap((p) => module.exports.botellas.map((n) => `${p.id}-${n}`)),
  "gratuita",
];

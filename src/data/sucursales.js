// Locales de Jardín Wines: salen en el carrusel "Nuestros locales" del inicio, el pie de página y el menú del celular.
// "mapa" es opcional: si falta se arma el link de Google Maps con la dirección.
//   calle / ciudad: lo que se lee grande en el inicio · foto: fachada (cuadrada, en /img/inicio)
//   buscar: lo que se busca en Google Maps para el mapa chico
module.exports = [
  {
    id: "centro",
    nombre: "Jardín Wines",
    direccion: "Junín 12 · San Miguel de Tucumán",
    calle: "Junín 12",
    ciudad: "San Miguel de Tucumán",
    foto: "/img/inicio/local-junin.webp",
    buscar: "Junín 12, San Miguel de Tucumán",
    mapa: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent("Junín 12, T4000 San Miguel de Tucumán, Tucumán"),
  },
  {
    id: "congreso",
    nombre: "Jardín Wines",
    direccion: "Congreso 194 · San Miguel de Tucumán",
    calle: "Congreso 194",
    ciudad: "San Miguel de Tucumán",
    foto: "/img/inicio/local-congreso.webp",
    buscar: "Congreso 194, San Miguel de Tucumán",
    mapa: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent("Congreso 194, T4000 San Miguel de Tucumán, Tucumán"),
  },
];

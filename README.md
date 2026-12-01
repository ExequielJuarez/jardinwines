# Jardín Wines — Tienda online

Vinoteca en San Miguel de Tucumán (Junín 12): vinos, espumantes, destilados, boxes de regalo y experiencias.
Hecha con Node + Express + EJS + MySQL (Sequelize), sobre la misma estructura del proyecto Magic Tecno.

**Regla de precios:** cada producto tiene precio **por unidad** y **por caja**.
Desde **6 botellas** en el carrito (iguales o surtidas) todo el pedido se cobra a precio por caja
(`MAYORISTA_DESDE = 6` en `src/services/carritoService.js`; en la base sigue llamándose `precio_mayor`).
Los boxes y combos tienen el mismo precio en los dos casos.

**Mayoría de edad:** al entrar se pide confirmar que el visitante es mayor de 18 años
(`partials/aviso-edad.ejs` + `public/js/aviso-edad.js`) y el pie muestra la leyenda de la Ley 24.788.

## Catálogo

Armado con los productos y promos del Instagram [@jardinwinestuc](https://www.instagram.com/jardinwinestuc/):
**8 categorías, 30 productos y 18 fotos** (en `public/img/productos`).
Está en `database/importar/catalogo.json` → `database/datos-prueba.sql`.

> ⚠️ Los precios son de referencia (salen de las promos publicadas). Revisalos desde el panel `/admin`
> o en `catalogo.json` antes de publicar. Los productos sin foto muestran una botella genérica.

Para cambiar el catálogo inicial: editá `catalogo.json` y regenerá el SQL:

```bash
npm run catalogo:generar   # regenera database/datos-prueba.sql
npm run db:instalar        # ⚠️ borra y vuelve a cargar la base
```

## Arrancar

1. MySQL o MariaDB encendido (XAMPP sirve: usuario `root` sin contraseña).
2. Copiá `.env.example` como `.env` (base: `tienda_jardinwines`).
3. Instalá y cargá la base:

```bash
npm install
npm run db:instalar
npm run dev
```

Abrí http://localhost:3000

Admin (se crea siempre, también en producción): usuario `admin` y contraseña `admin1234` (o `admin@jardinwines.com`), panel en `/admin`. Cliente de prueba: `demo@tienda.com / Demo1234`.

## Qué hay en cada lugar

| Archivo | Qué es |
|---|---|
| `src/views/inicio.ejs` + `public/css/inicio-jw.css` | Portada: hero, beneficios, categorías, promos, boxes de regalo, selección y experiencias |
| `src/views/partials/header.ejs` | Barra superior rotativa, logo, buscador y accesos |
| `src/views/partials/tarjeta.ejs` | Tarjeta de producto (precio por unidad y por caja) |
| `src/views/partials/sidebar.ejs` | Menú lateral de categorías |
| `src/views/catalogo.ejs` | `/productos`, `/categoria/:slug` y `/buscar` |
| `public/css/jardinwines.css` | Todo el diseño de la marca (bordó, dorado y crema del logo) |
| `public/js/jardinwines.js` | Menú de categorías y agregar al carrito desde las tarjetas |
| `src/helpers/iconos.js` | Íconos de línea y el de cada categoría (copa, uva, regalo…) |
| `src/helpers/tienda.js` | WhatsApp (381 211-3386), Instagram, dirección y horarios |

Más detalles de la base de datos en `database/README.md`; pagos en `PAGOS.md`; publicar en `DEPLOY.md` / `DONWEB.md`.

# Productos con stock: listado, categorías y fotos

Esta carpeta tiene los **445 productos con stock** sacados de `artgeneral.xls`, cada uno con su categoría y su foto con fondo blanco. Está preparada para cargarla en la base de datos.

## Archivos

| Archivo | Qué tiene |
|---|---|
| `productos.json` | El listado completo. Es el archivo para cargar en la DB. |
| `productos-por-categoria.json` | El mismo listado, agrupado: cada categoría con sus productos adentro. |
| `artgeneral.xls` | El Excel original del que salió todo, con todos los productos, incluso los que no tienen stock. |
| `productos.csv` | El mismo listado en CSV (UTF-8, separado por comas), para abrir en Excel. |
| `categorias.json` | Las 24 categorías, con `nombre`, `slug`, `orden` y cuántos productos tiene cada una. |
| `*.jpg` | Una foto por producto: 800×800, fondo blanco, producto centrado. |
| `indice.json` | El índice que se usó para armar las fotos. Queda solo como referencia; `productos.json` ya lo incluye. |
| `revision.html` | Página para ver todas las fotos agrupadas por categoría. Se abre con doble clic. |

## Campos de `productos.json`

```json
{
  "nombre": "13 MALBEC LUNA DE CUARZO",
  "ean": null,
  "precio": 20000,
  "stock": 9,
  "categoria": "Vinos tintos",
  "categoria_slug": "vinos-tintos",
  "foto": "/img/productos/stock/13-malbec-luna-de-cuarzo.jpg",
  "foto_revisar": false
}
```

- `nombre`: el nombre tal cual figura en el Excel, en mayúsculas y abreviado. Por ejemplo, `MB` es Malbec y `CS` es Cabernet Sauvignon.
- `ean`: el código de barras. Vale `null` en 190 productos que no lo tienen en el Excel.
- `precio`: el precio de venta del Excel, en pesos. **Hay 4 productos con precio 0**: CAVA DON CARLOS MB, SEÑA, PASAPORTE y AIREADOR DE CATADOR. Hay que completarlos a mano antes de publicarlos.
- `stock`: las unidades en stock según el Excel.
- `categoria` / `categoria_slug`: una de las 24 categorías de `categorias.json`.
- `foto`: la ruta pública de la imagen, lista para usar en `producto_imagenes.ruta`. Vale `null` en 21 productos sin foto (cajas, chapas, sets, algunos snacks Sadrin, etc.).
- `foto_revisar`: vale `true` en 9 productos cuya foto muestra un pack o una variante y conviene revisar: Argana CS, Argana SY, Arganax2, Caña Rancho, Forastero Red Blend, La Triestina Triple Sec, Pequeña Vasija, Sernova Ice Pop y Zedryc chica.

## Números

- 445 productos en total: 424 con foto y 21 sin foto.
- 24 categorías:
  - **Bebidas:**
    - Vinos tintos (161), Vinos blancos (69), Vinos rosados (10), Espumantes (27), Sidras (6), Cervezas (22).
    - Whisky (9), Vodka (18), Gin (5), Ron y cachaça (4), Tequila (1), Fernet y amargos (4), Aperitivos y vermut (8), Licores (20).
    - Aguas (5), Gaseosas, jugos y tónicas (13), Energizantes (3).
  - **Comestibles:** Papas fritas (7), Snacks Sadrin y frutos secos (5), Alfajores (3), Almacén (10).
  - **Accesorios:** Copas y vasos (12), Sacacorchos y accesorios (16), Cajas y estuches (7).

## Antes de cargar

- Estas categorías **no son las mismas** que las 7 de `database/importar/catalogo.json` (vinos-tintos, blancos-y-rosados, espumantes, destilados, aperitivos, boxes-de-regalo, combos-y-promos). Hay que decidir si se crean estas 24 o si se agrupan dentro de las existentes.
- Las fotos son imágenes encontradas en internet. Conviene darles una mirada en `revision.html` antes de publicarlas.

# Promo Colombia

Sitio estático en español para ayudar a compradores en Colombia a revisar promociones internacionales con contexto: variante, precio histórico comparable, envío e importación.

## Estado

- Incluye diez guías originales, políticas básicas y una calculadora que se ejecuta en el navegador.
- Incluye una sección informativa de vuelos y hoteles con el punto previsto para conectar un backend de tarifas; aún no consulta fuentes ni muestra precios de viajes.
- No obtiene cotizaciones, no conecta catálogos y no guarda productos ni precios.
- No hay enlaces de afiliado activos. La página pública no afirma pertenecer a Amazon ni a eBay.
- La calculadora depende de los números que ingresa la persona; su resultado no es una cotización.

## Publicación

Se publica como sitio estático con GitHub Pages. No requiere build ni dependencias de Node. El repositorio del sitio contiene únicamente este proyecto.

## Mantenimiento

Al cambiar la URL pública, actualiza `sitemap.xml` y `robots.txt`. Verifica fechas, fuentes aduaneras, políticas de tienda y cualquier divulgación antes de modificar el contenido.

Para conectar un proveedor de vuelos u hoteles, consulta [`INTEGRACION-VIAJES.md`](INTEGRACION-VIAJES.md). GitHub Pages sirve el sitio estático; la API y las credenciales deben vivir en un backend separado.

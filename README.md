# Promo Colombia

Sitio estático en español para ayudar a compradores en Colombia a revisar promociones internacionales con contexto: variante, precio histórico comparable, envío e importación.

## Estado

- Incluye diez guías originales, políticas básicas y una calculadora que se ejecuta en el navegador.
- Incluye una ficha piloto de vuelo más hotel cargada desde `travel-pilot.json`, con enlaces y observaciones fechadas de fuentes públicas. El total es una estimación manual.
- Incluye el backend de búsqueda `travel-api/` y un Blueprint gratuito de Render en `render.yaml`. La búsqueda automática requiere una cuenta/clave SerpApi y desplegar el servicio; aún no está activo.
- No obtiene cotizaciones en vivo, no conecta catálogos y no guarda productos ni históricos; el total de viaje es una estimación basada en las observaciones anotadas en la ficha del piloto.
- No hay enlaces de afiliado activos. La página pública no afirma pertenecer a Amazon ni a eBay.
- La calculadora depende de los números que ingresa la persona; su resultado no es una cotización.

## Publicación

Se publica como sitio estático con GitHub Pages. No requiere build ni dependencias de Node. El repositorio del sitio contiene únicamente este proyecto.

## Mantenimiento

Al cambiar la URL pública, actualiza `sitemap.xml` y `robots.txt`. Verifica fechas, fuentes aduaneras, políticas de tienda y cualquier divulgación antes de modificar el contenido.

Para desplegar y conectar el piloto, consulta [`travel-api/README.md`](travel-api/README.md) y [`INTEGRACION-VIAJES.md`](INTEGRACION-VIAJES.md). GitHub Pages sirve el sitio estático; la clave SerpApi vive como secreto del backend.

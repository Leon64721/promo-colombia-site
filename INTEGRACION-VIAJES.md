# Integración de vuelos y hoteles

## Piloto visible en la web

La sección `#viajes` carga `travel-pilot.json` desde `app.js` y calcula un total estimado para Bogotá–Cartagena, ida y vuelta del 29 al 31 de enero de 2027, dos viajeros y una habitación para dos adultos.

- Vuelo: un listado de Despegar mostró JetSMART directo desde COP $229.409 por persona para esas fechas. Al abrir el resumen de la ruta, Despegar mostró otra oferta general (COP $341.064), sin confirmar ese importe para las mismas fechas. La ficha conserva el precio por fecha como referencia no confirmada y estima dos pasajeros multiplicándolo por dos: COP $458.818.
- Hotel: HelloAxel publica una referencia de USD $77 por dos noches en hotel 3★ para esas fechas. Su página informa que los importes proceden de tarifas recientes y se refrescan al consultar habitaciones; la tarifa final debe revisarse en el sitio del vendedor.
- Conversión: TRM USD/COP de 3.498,46 para el 28 de noviembre de 2026. La web convierte USD $77 a COP $269.381.
- Total indicativo con el precio por fecha listado: COP $728.199. Como Despegar mostró cifras distintas entre la lista y el resumen de ruta, este total puede no corresponder a una tarifa comprable. No incluye equipaje opcional ni cargos no publicados y no constituye cotización de compra.

Las observaciones son una captura referenciada, no un feed en vivo ni un histórico. No se afirma que el resultado sea una promoción frente a su precio habitual. Las páginas de origen y la fecha de observación se muestran en el piloto.

## Alcance técnico actual

`index.html` muestra formularios con criterios piloto y abre las páginas de origen. Los campos no se envían a proveedores ni modifican el enlace; la persona debe volver a indicar sus criterios en el sitio de reserva. `travel-pilot.json` es el feed estático que carga la ficha.

GitHub Pages solo sirve archivos estáticos. No hay backend, API de búsqueda, credenciales de producción, reserva, ni almacenamiento de observaciones. Flight Finder es una aplicación autoalojada independiente que necesita su propio servidor, autenticación y configuración; no basta con clonar el repositorio al lado del sitio.

## Conexión automática pendiente

1. Desplegar un backend en un servicio aparte y configurar el dominio para que la página pueda consultarlo.
2. Elegir fuentes de vuelos y hoteles con acceso autorizado, revisar sus términos, API y límites. No se usarán VPN para evadir controles de acceso o términos.
3. Crear una ruta como `GET /api/viajes/buscar`, con validación de fechas, ocupación, moneda y límites de consulta.
4. Guardar claves solo como secretos del servidor, nunca en los archivos del sitio.
5. Guardar cada observación con proveedor, ruta o propiedad, fechas, ocupación, tarifa y cargos incluidos, moneda, URL y hora de consulta. Comparar solo condiciones equivalentes.

El backend de referencia ahora está preparado en `travel-api`. Usa SerpApi para Google Flights y Google Hotels, valida criterios, mantiene la clave del proveedor en el servidor, limita las consultas, cachea búsquedas durante diez minutos y solo entrega un total cuando el hotel incluye impuestos reportados. Sigue sin existir una clave de proveedor o una URL de backend desplegada.

La plantilla `render.yaml` deja preparado Render en plan gratuito. Para activarlo, conecta este repositorio a Render, guarda `SERPAPI_API_KEY` como secreto del servicio y completa el deploy. Luego configura `travel-api-config.json` con la URL HTTPS que entrega Render y publica esa configuración en GitHub Pages. El sitio no debe publicarse con una URL local. La página todavía puede mostrar `travel-pilot.json` mientras no se configure el backend.

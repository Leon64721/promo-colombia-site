# Integración de vuelos y hoteles

## Estado actual

La sección pública vive en `index.html`, dentro de `#viajes`. Su navegación y estilos están en `styles.css`. Los formularios de vuelos y hoteles son una maqueta local: `app.js` evita el envío y explica que no existe una fuente. El sitio se publica con GitHub Pages, así que hoy solo sirve archivos estáticos: **no hay búsquedas reales, proveedor conectado, endpoint, historial persistente ni precios de viajes**.

La tarjeta “Punto de conexión” de la página muestra el flujo propuesto. El repositorio Flight Finder (`https://github.com/affromero/flight-finder`) es una aplicación independiente que se instala y ejecuta en su propio servidor; clonar sus archivos junto a este sitio no lo conecta automáticamente. Antes de usarlo como fuente hay que confirmar qué interfaz de lectura ofrece, cómo se autentica y si su despliegue permite el acceso que necesita esta web.

## Punto de conexión previsto

1. **Interfaz:** `index.html#viajes` muestra los módulos de vuelos y hoteles. Cuando exista un backend, `app.js` enviará los criterios de búsqueda y presentará las respuestas verificadas.
2. **API propia:** crear un servicio backend con una ruta como `GET /api/viajes/buscar?tipo=vuelos&origen=BOG&destino=MAD&salida=2027-03-10`. Para hoteles, la solicitud incluiría destino, entrada, salida, huéspedes y habitaciones.
3. **Adaptador de proveedor:** en el backend, agregar un adaptador por fuente autorizada (por ejemplo, `travel-api/src/providers/<proveedor>.js`). Ese adaptador traduce la respuesta del proveedor al formato común del sitio.
4. **Historial:** guardar cada observación con proveedor, identificador de ruta/propiedad, fechas y condiciones, importe, moneda, cargos incluidos, URL de origen y `observed_at`. No comparar tarifas con diferente ocupación, equipaje, habitación o condiciones.

Formato mínimo sugerido para una tarifa normalizada:

```json
{
  "kind": "flight",
  "provider": "nombre-de-la-fuente",
  "item_id": "id-estable-del-proveedor",
  "price": 0,
  "currency": "COP",
  "observed_at": "2026-01-01T12:00:00Z",
  "source_url": "https://ejemplo.invalid/resultado",
  "conditions": {}
}
```

Los valores anteriores solo describen el esquema; no son una tarifa ni un proveedor configurado.

## Seguridad y decisiones pendientes

- Las claves se guardan como secretos del backend, nunca en `index.html`, `styles.css` o `app.js`.
- GitHub Pages no ejecuta el endpoint. Habrá que desplegar un backend y configurar el dominio para que la web pueda llamarlo; el endpoint de esta nota es una propuesta, todavía no existe.
- Vuelos y hoteles pueden requerir proveedores distintos, credenciales, permisos y condiciones de uso diferentes. Hay que elegir la fuente y revisar sus límites antes de implementar llamadas.
- El historial se puede mostrar cuando empecemos a almacenar observaciones suficientes. Esta página no presenta ofertas ni inventa precios mientras tanto.
- La selección de mercado debe seguir la ubicación y el destino reales que devuelva la fuente. No se usarán VPN para evadir controles de acceso o términos del proveedor.

## Referencia del proyecto de viajes

Flight Finder se describe como una aplicación autoalojada para seguir vuelos, hoteles y alquileres. Si se decide reutilizarlo, primero se comprobará si puede ser el servicio backend de esta web o si solo conviene reutilizar partes de su código. No se ha conectado ni desplegado en esta etapa.

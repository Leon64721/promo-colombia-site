# Promo Colombia Travel API

Servicio Node.js con contenedor Docker para la búsqueda de vuelos + hoteles. Las claves del proveedor permanecen en el servidor.

## Proveedor del piloto

Usa SerpApi para Google Flights y Google Hotels, con mercado `co`, idioma español y moneda COP. Una búsqueda combinada consume dos búsquedas del proveedor. Google Hotels expone precios de habitación para la estancia; si no devuelve un total con impuestos, el backend no suma el hotel al total combinado. El piloto limita hoteles a una habitación porque la API documentada no ofrece un parámetro de habitaciones.

El plan gratuito publicado de SerpApi incluye 250 búsquedas al mes; el backend limita por defecto a 120 consultas al proveedor por día y guarda resultados en caché durante 60 minutos (`CACHE_TTL_MINUTES`). Un pre-calentamiento horario (`GET /internal/precargar?token=WARMUP_TOKEN`) consulta por adelantado doce rutas populares desde Colombia para la fecha de viaje del próximo fin de semana, de modo que las consultas de usuarios se sirven desde la caché sin gastar cuota. Tiene protección por token, cooldown de 55 minutos y corte automático cuando la cuota diaria baja de 8 búsquedas. Pendiente programar el disparador horario: un Cron Job de Render requiere tarjeta registrada en la cuenta; la alternativa sin costo es GitHub Actions con el token como secreto del repositorio. Los contadores y la caché viven en memoria del servicio; para un despliegue con varias instancias hay que sustituirlos por almacenamiento compartido y una cuota mensual persistente.

## Ejecutar localmente

1. Copia `.env.example` a `.env`.
2. Guarda tu clave privada de SerpApi en `SERPAPI_API_KEY` y agrega el origen local del sitio a `ALLOWED_ORIGINS`.
3. Ejecuta `node server.mjs` (Node 22 o superior).
4. Comprueba `http://localhost:8787/health`.
5. En `../travel-api-config.json`, usa `{"apiBaseUrl":"http://localhost:8787"}` solo para la vista local.

No compartas `.env` ni incluyas la clave en el sitio estático. La web pública debe usar el HTTPS del servicio desplegado en `travel-api-config.json`.

## Despliegue con Docker

Construye `docker build -t promo-colombia-travel-api .` dentro de esta carpeta. Para Render, el archivo `../render.yaml` deja un servicio Docker en el plan gratuito, con health check, CORS, límites y `SERPAPI_API_KEY` pendiente de introducir como secreto. Render entrega HTTPS y una URL `onrender.com`; el nivel gratuito duerme tras 15 minutos sin tráfico y tarda aproximadamente un minuto en despertar. El plan pagado publicado parte de USD $7/mes y permanece activo; no se ha seleccionado ni contratado.

En otro host, ejecuta el contenedor con los valores de entorno del `.env` cargados como secretos, exponiendo el puerto definido por `PORT`. En el panel del host establece `SERPAPI_API_KEY`, `ALLOWED_ORIGINS` (dominio público del sitio y, si hace falta, localhost), `DAILY_API_SEARCH_LIMIT` y `RATE_LIMIT_PER_MINUTE`. No subas credenciales a Git.

Configura un chequeo de salud `GET /health`, HTTPS y una única instancia al iniciar el piloto. `TRUST_PROXY=true` en `render.yaml` está pensado únicamente para Render, cuyos proxies entregan la IP de cliente en `X-Forwarded-For`; en otro host, confirma su comportamiento antes de activarlo. Configura el valor público del backend en `../travel-api-config.json` y publica juntos esos cambios después de verificar el servicio.

## API

`POST /api/viajes/buscar` recibe JSON con:

```json
{
  "flight": { "origin": "BOG", "destination": "CTG", "departure": "2027-01-29", "returnDate": "2027-01-31", "adults": 2, "windowDays": 2 },
  "hotel": { "destination": "Cartagena", "checkIn": "2027-01-29", "checkOut": "2027-01-31", "adults": 2, "rooms": 1 }
}
```

`windowDays` (0–3, opcional) controla la ventana flexible; por defecto es 3, así que toda búsqueda compara automáticamente las fechas ±3 días con la misma duración de viaje, muestra el vuelo más barato por fecha y consulta el hotel en la fecha elegida. Cada fecha adicional consume una búsqueda del proveedor (±3 días = 8 búsquedas); ver `../INVESTIGACION-MOTORES.md`.

El resultado incluye la hora de consulta, ofertas, enlaces a las fuentes, moneda, errores parciales y `tripTotal` solamente cuando hay un precio de vuelo y un total de hotel con impuestos reportados en la misma moneda. La búsqueda no reserva ni garantiza disponibilidad.

## Antes de activarlo

- Crear y configurar la cuenta SerpApi; guardar la clave como secreto del servicio.
- Elegir el host del contenedor y completar allí la configuración HTTPS y CORS.
- Verificar precios, condiciones de uso y enlaces en los vendedores antes de exponer resultados a usuarios.
- Decidir si el piloto requiere persistencia de cuota, límites distribuidos, alertas e historial de precios.

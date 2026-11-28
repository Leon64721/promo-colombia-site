# Investigación de motores de búsqueda de viajes y cruceros

Fecha: 2026-11-28. Pregunta: ¿existe ya un motor o repositorio que compare vuelos y hoteles con fechas flexibles (±días), arme el mejor paquete y busque descuentos de cruceros, comprable desde Colombia?

## Conclusión

No se encontró un motor o repositorio open-source completo y mantenido que haga todo eso de forma integrable. El estado del arte es orquestar APIs comerciales; por eso el piloto implementa la búsqueda flexible sobre SerpApi (Google Flights + Google Hotels), que ya está activa y configurada.

## Alternativas evaluadas

- **Amadeus Self-Service** (developers.amadeus.com): tiene "Flight Cheapest Date Search" (precios por fecha alrededor de la elegida) y Hotel Search. Cubre Colombia. Requiere pasar a producción de pago; en el piloto sustituiría a SerpApi pero exige contratación.
- **Skyscanner** (developers.skyscanner.net): excelente para fechas flexibles vía caché de precios, pero el acceso self-service está cerrado; requiere aprobación como socio/afiliado.
- **Kiwi.com Tequila** (tequila.kiwi.com): motor potente con combos, pero acceso con lista de espera/aprobación.
- **Travelpayouts/Aviasales** (travelpayouts.com): afiliados con calendario de precios cacheado y deep-links; útil para monetizar, no para cotización en vivo propia. Aprobación sencilla.
- **Repos GitHub**: no hay un proyecto mantenido de "vuelos+hotel→paquete" con licencia permisiva; los scrapers de Kayak/Google Flights son frágiles y de dudosa legalidad. Se descartaron como base.

## Cruceros

- No existe API pública self-service para cotizar cruceros. Opciones existentes (Cruisebe, Cruisewatch, ODYSSEY Systems) son acuerdos comerciales B2B.
- Las líneas (Royal Caribbean, MSC, Carnival, Norwegian) solo venden por web propia o agentes. El piloto muestra accesos oficiales en la sección #cruceros de la web.
- Vía de monetización futura: programas de afiliados de CruiseDirect/Cruise.com (redes tipo Impact/CJ), sujeto a aprobación.

## Decisiones prácticas del piloto

1. Búsqueda flexible implementada en `travel-api/server.mjs`: por defecto compara ±3 días alrededor de las fechas indicadas (misma duración de viaje), toma el vuelo más barato y consulta el hotel en esas fechas. Cada fecha cuesta una búsqueda del proveedor: ±3 días = 7 vuelos + 1 hotel = 8 búsquedas.
2. Límites elevados: `DAILY_API_SEARCH_LIMIT=48` y `RATE_LIMIT_PER_MINUTE=8` (render.yaml y valores por defecto del backend). Con el plan gratuito de SerpApi (250 búsquedas/mes) esto equivale a unas 6 búsquedas flexibles al día; si hay más tráfico, conviene plan de pago o migrar a Amadeus.
3. Listados de aeropuertos/ciudades en la web para evitar escribir códigos IATA.
4. Próximo paso recomendado: solicitar Travelpayouts (afiliados, calendario de precios) y, si el volumen crece, evaluar Amadeus de pago.

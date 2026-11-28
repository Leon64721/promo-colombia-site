import { createHash } from 'node:crypto';
import { createServer } from 'node:http';

const PORT = Number(process.env.PORT || 8787);
const API_KEY = process.env.SERPAPI_API_KEY || '';
const ALLOWED_ORIGINS = new Set((process.env.ALLOWED_ORIGINS || 'http://127.0.0.1:8765,http://localhost:8765')
  .split(',').map(value => value.trim()).filter(Boolean));
const DAILY_API_SEARCH_LIMIT = positiveInt(process.env.DAILY_API_SEARCH_LIMIT, 48);
const RATE_LIMIT_PER_MINUTE = positiveInt(process.env.RATE_LIMIT_PER_MINUTE, 8);
const TRUST_PROXY = process.env.TRUST_PROXY === 'true';
const cache = new Map();
const rateBuckets = new Map();
const dailyUsage = new Map();
const CACHE_TTL_MS = positiveInt(process.env.CACHE_TTL_MINUTES, 60) * 60_000;
const WARMUP_TOKEN = process.env.WARMUP_TOKEN || '';

function positiveInt(value, fallback) {
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 ? number : fallback;
}

function send(response, status, data, origin) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    ...(origin && ALLOWED_ORIGINS.has(origin) ? {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Vary': 'Origin',
    } : {}),
  });
  response.end(data === null ? '' : JSON.stringify(data));
}

function requestIp(request) {
  if (TRUST_PROXY) {
    const forwarded = request.headers['x-forwarded-for'];
    if (typeof forwarded === 'string' && forwarded.length < 512) return forwarded.split(',')[0].trim();
  }
  return request.socket.remoteAddress || 'unknown';
}

function rateLimited(request) {
  const key = requestIp(request);
  const now = Date.now();
  const bucket = rateBuckets.get(key) || { count: 0, resetAt: now + 60_000 };
  if (bucket.resetAt <= now) { bucket.count = 0; bucket.resetAt = now + 60_000; }
  bucket.count += 1;
  rateBuckets.set(key, bucket);
  if (rateBuckets.size > 10_000) {
    for (const [ip, entry] of rateBuckets) if (entry.resetAt <= now) rateBuckets.delete(ip);
  }
  return bucket.count > RATE_LIMIT_PER_MINUTE;
}

function consumeDailySearch() {
  const day = new Date().toISOString().slice(0, 10);
  const count = dailyUsage.get(day) || 0;
  if (count >= DAILY_API_SEARCH_LIMIT) throw Object.assign(new Error('Se alcanzó el límite diario de consultas del piloto.'), { statusCode: 429 });
  dailyUsage.set(day, count + 1);
  for (const key of dailyUsage.keys()) if (key !== day) dailyUsage.delete(key);
}

function validDate(value, name) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error(`${name}: usa formato YYYY-MM-DD.`);
  const date = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw new Error(`${name}: fecha inválida.`);
  return date;
}

function normalize(payload) {
  if (!payload || typeof payload !== 'object') throw new Error('Faltan los criterios del viaje.');
  const flight = payload.flight;
  const hotel = payload.hotel;
  if (!flight || !hotel) throw new Error('Envía criterios de vuelo y hotel.');
  const origin = String(flight.origin || '').trim().toUpperCase();
  const destination = String(flight.destination || '').trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(origin) || !/^[A-Z]{3}$/.test(destination) || origin === destination) throw new Error('Origen y destino deben ser códigos IATA distintos de tres letras.');
  const departure = validDate(flight.departure, 'Ida');
  const returnDate = validDate(flight.returnDate, 'Regreso');
  const today = new Date(); today.setUTCHours(0, 0, 0, 0);
  const latest = new Date(today); latest.setUTCDate(latest.getUTCDate() + 365);
  if (departure < today || returnDate <= departure || departure > latest || returnDate > latest) throw new Error('El viaje debe estar dentro de los próximos 365 días y el regreso debe ser posterior a la ida.');
  const windowDays = positiveInt(flight.windowDays, 3);
  if (windowDays > 3) throw new Error('La ventana de fechas flexibles admite como máximo ±3 días.');
  const adults = positiveInt(flight.adults, 0);
  const hotelAdults = positiveInt(hotel.adults, 0);
  const rooms = positiveInt(hotel.rooms, 0);
  if (adults < 1 || adults > 8 || hotelAdults !== adults) throw new Error('Usa de 1 a 8 adultos y la misma cantidad en vuelo y hotel.');
  if (rooms !== 1) throw new Error('El proveedor piloto solo permite cotizar una habitación por búsqueda.');
  const place = String(hotel.destination || '').trim();
  if (!place || place.length > 80 || /[\u0000-\u001f]/.test(place)) throw new Error('Indica un destino de hotel válido.');
  const checkIn = validDate(hotel.checkIn, 'Entrada');
  const checkOut = validDate(hotel.checkOut, 'Salida');
  if (checkOut <= checkIn) throw new Error('La salida del hotel debe ser posterior a la entrada.');
  return { flight: { origin, destination, departure: flight.departure, returnDate: flight.returnDate, adults, windowDays }, hotel: { destination: place, checkIn: hotel.checkIn, checkOut: hotel.checkOut, adults: hotelAdults, rooms } };
}

async function serpApiSearch(parameters) {
  consumeDailySearch();
  const url = new URL('https://serpapi.com/search.json');
  for (const [key, value] of Object.entries({ ...parameters, api_key: API_KEY })) url.searchParams.set(key, String(value));
  const response = await fetch(url, { signal: AbortSignal.timeout(20_000), headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`La fuente de viaje respondió con estado ${response.status}.`);
  const data = await response.json();
  if (data.error) throw new Error('La fuente de viaje no pudo completar la búsqueda.');
  return data;
}

function safeHttps(value, fallback) {
  try { const url = new URL(value); return url.protocol === 'https:' ? url.toString() : fallback; }
  catch { return fallback; }
}

function flightResults(data, criteria) {
  const offers = [...(data.best_flights || []), ...(data.other_flights || [])]
    .filter(offer => Number.isFinite(offer.price) && offer.price > 0)
    .slice(0, 10)
    .map(offer => ({
      price: offer.price,
      currency: data.search_parameters?.currency || 'COP',
      travelers: criteria.adults,
      airlines: [...new Set((offer.flights || []).map(segment => segment.airline).filter(Boolean))],
      stops: Array.isArray(offer.layovers) ? offer.layovers.length : null,
      durationMinutes: Number.isFinite(offer.total_duration) ? offer.total_duration : null,
      sourceUrl: safeHttps(data.search_metadata?.google_flights_url,
        `https://www.google.com/travel/flights?hl=es-419&gl=co&curr=COP#flt=${criteria.origin}.${criteria.destination}.${criteria.departure}*${criteria.destination}.${criteria.origin}.${criteria.returnDate}`),
    }));
  return { provider: 'Google Flights vía SerpApi', offers, priceLevel: data.price_insights?.price_level || null,
    typicalPrice: Number.isFinite(data.price_insights?.typical_price) ? data.price_insights.typical_price : null,
    currency: data.search_parameters?.currency || 'COP' };
}

function hotelResults(data, criteria) {
  const properties = (data.properties || []).slice(0, 30).map(property => {
    const total = property.total_rate || {};
    const afterTax = Number.isFinite(total.extracted_after_taxes_fees) ? total.extracted_after_taxes_fees : null;
    const displayed = Number.isFinite(total.extracted_display_price) ? total.extracted_display_price
      : Number.isFinite(property.extracted_price) ? property.extracted_price : null;
    const amount = afterTax ?? displayed;
    const sourceUrl = (property.prices || []).find(item => typeof item.link === 'string')?.link || property.link;
    return {
      name: typeof property.name === 'string' ? property.name : 'Alojamiento',
      price: amount,
      currency: data.search_parameters?.currency || 'COP',
      taxesIncluded: afterTax !== null,
      adults: criteria.adults,
      rooms: criteria.rooms,
      sourceUrl: safeHttps(sourceUrl, `https://www.google.com/travel/hotels/${encodeURIComponent(criteria.destination)}?checkin=${criteria.checkIn}&checkout=${criteria.checkOut}&adults=${criteria.adults}`),
    };
  }).filter(property => Number.isFinite(property.price) && property.price > 0)
    .sort((a, b) => Number(b.taxesIncluded) - Number(a.taxesIncluded) || a.price - b.price).slice(0, 10);
  return { provider: 'Google Hotels vía SerpApi', offers: properties, currency: data.search_parameters?.currency || 'COP' };
}

function shiftDate(value, days) {
  const date = new Date(`${value}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

async function searchTravel(criteria) {
  const key = createHash('sha256').update(JSON.stringify(criteria)).digest('hex');
  const cached = cache.get(key);
  if (cached && cached.expiresAt > Date.now()) return { ...cached.value, cached: true };
  const result = await searchTravelRemote(criteria);
  cache.set(key, { value: result, expiresAt: Date.now() + CACHE_TTL_MS });
  if (cache.size > 500) for (const [cacheKey, entry] of cache) if (entry.expiresAt <= Date.now()) cache.delete(cacheKey);
  return result;
}

async function searchTravelRemote(criteria) {
  const { origin, destination, adults, windowDays } = criteria.flight;
  const stayNights = Math.round((new Date(`${criteria.flight.returnDate}T00:00:00Z`) - new Date(`${criteria.flight.departure}T00:00:00Z`)) / 86_400_000);
  const offsets = [];
  for (let offset = -windowDays; offset <= windowDays; offset += 1) offsets.push(offset);
  const today = new Date().toISOString().slice(0, 10);
  const flightReplies = await Promise.allSettled(offsets.map(async (offset) => {
    const departureDate = shiftDate(criteria.flight.departure, offset);
    const returnDateValue = shiftDate(departureDate, stayNights);
    if (departureDate < today) return { skip: true };
    const reply = await serpApiSearch({
      engine: 'google_flights', gl: 'co', hl: 'es-419', currency: 'COP', type: '1',
      departure_id: origin, arrival_id: destination,
      outbound_date: departureDate, return_date: returnDateValue,
      adults, travel_class: '1', sort_by: '2',
    });
    return { date: departureDate, returnDate: returnDateValue, reply };
  }));
  const datePrices = [];
  let bestFlight = null;
  let bestFlightOffer = null;
  for (const reply of flightReplies) {
    if (reply.status !== 'fulfilled' || reply.value.skip) continue;
    const result = flightResults(reply.value.reply, { origin, destination, departure: reply.value.date, returnDate: reply.value.returnDate, adults });
    const cheapest = result.offers[0];
    if (cheapest) datePrices.push({ date: reply.value.date, price: cheapest.price, currency: cheapest.currency });
    if (cheapest && (!bestFlightOffer || cheapest.price < bestFlightOffer.price)) { bestFlightOffer = cheapest; bestFlight = { ...result, departureDate: reply.value.date, returnDate: reply.value.returnDate }; }
  }
  datePrices.sort((a, b) => a.price - b.price);
  const chosenDeparture = bestFlight ? bestFlight.departureDate : criteria.flight.departure;
  const chosenReturn = bestFlight ? bestFlight.returnDate : criteria.flight.returnDate;
  const hotelReply = await Promise.allSettled([serpApiSearch({
    engine: 'google_hotels', gl: 'co', hl: 'es-419', currency: 'COP', geo_search: 'true', sort_by: '3',
    q: `hoteles en ${criteria.hotel.destination}`, check_in_date: chosenDeparture,
    check_out_date: chosenReturn, adults: criteria.hotel.adults, children: '0',
  })]);
  const hotel = hotelReply[0].status === 'fulfilled' ? hotelResults(hotelReply[0].value, { ...criteria.hotel, checkIn: chosenDeparture, checkOut: chosenReturn }) : null;
  const errors = [];
  if (!bestFlight) errors.push({ source: 'flight', message: 'No se pudieron consultar los vuelos ahora.' });
  if (hotelReply[0].status === 'rejected') errors.push({ source: 'hotel', message: 'No se pudieron consultar los hoteles ahora.' });
  const bestHotel = hotel?.offers[0];
  const tripTotal = bestFlightOffer && bestHotel && bestHotel.taxesIncluded && bestFlightOffer.currency === bestHotel.currency
    ? { amount: bestFlightOffer.price + bestHotel.price, currency: bestFlightOffer.currency, flightAmount: bestFlightOffer.price, hotelAmount: bestHotel.price, taxesIncluded: true }
    : null;
  return { observedAt: new Date().toISOString(), criteria: { ...criteria, flight: { ...criteria.flight, departure: chosenDeparture, returnDate: chosenReturn }, hotel: { ...criteria.hotel, checkIn: chosenDeparture, checkOut: chosenReturn } }, flight: bestFlight, hotel, datePrices, tripTotal, errors,
    note: bestFlight && windowDays > 0 ? `Se compararon las fechas indicadas ±${windowDays} día(s) y se muestran las más baratas con la misma duración de viaje; el hotel se consultó en esas fechas. La disponibilidad y el precio final se confirman al reservar.`
      : tripTotal ? 'Total para el número de viajeros solicitado; la disponibilidad y el precio final se confirman al reservar.'
      : 'No se suma un total cuando faltan datos, no coincide la moneda o el proveedor no confirma el hotel con impuestos incluidos.' };
}

function nextTripDates() {
  const date = new Date();
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() + 14);
  while (date.getUTCDay() !== 6) date.setUTCDate(date.getUTCDate() + 1);
  const departure = date.toISOString().slice(0, 10);
  const back = new Date(date); back.setUTCDate(back.getUTCDate() + 3);
  return { departure, returnDate: back.toISOString().slice(0, 10) };
}

const DEFAULT_WARMUP_ROUTES = [
  ['BOG', 'CTG', 'Cartagena'], ['BOG', 'MDE', 'Medellín'], ['BOG', 'ADZ', 'San Andrés'],
  ['BOG', 'SMR', 'Santa Marta'], ['BOG', 'CLO', 'Cali'], ['MDE', 'CTG', 'Cartagena'],
  ['BOG', 'MIA', 'Miami'], ['BOG', 'MAD', 'Madrid'], ['BOG', 'CUN', 'Cancún'],
  ['BOG', 'PTY', 'Panamá'], ['BOG', 'PUJ', 'Punta Cana'], ['MDE', 'MIA', 'Miami'],
];

function warmupRoutes() {
  const raw = process.env.WARMUP_ROUTES;
  if (!raw) return DEFAULT_WARMUP_ROUTES;
  const parsed = raw.split(';').map(item => item.split(',').map(v => v.trim())).filter(r => r.length === 3);
  return parsed.length ? parsed : DEFAULT_WARMUP_ROUTES;
}

let warmupStatus = { at: null, running: false, results: [] };
let lastWarmupStart = 0;

async function runWarmup() {
  const day = new Date().toISOString().slice(0, 10);
  const results = [];
  const dates = nextTripDates();  for (const [origin, destination, city] of warmupRoutes()) {
    const route = `${origin}-${destination}`;
    if (DAILY_API_SEARCH_LIMIT - (dailyUsage.get(day) || 0) < 8) { results.push({ route, skipped: 'cuota diaria agotada' }); continue; }
    try {
      const result = await searchTravel({
        flight: { origin, destination, departure: dates.departure, returnDate: dates.returnDate, adults: 2, windowDays: 3 },
        hotel: { destination: city, checkIn: dates.departure, checkOut: dates.returnDate, adults: 2, rooms: 1 },
      });
      results.push({ route, dates: [dates.departure, dates.returnDate], cheapestDate: result.criteria.flight.departure,
        cheapestPrice: result.flight?.offers[0]?.price ?? null, currency: result.flight?.currency ?? 'COP', cached: Boolean(result.cached) });
    } catch { results.push({ route, error: true }); }
  }
  return results;
}

async function readBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 12_000) throw Object.assign(new Error('La solicitud supera el límite permitido.'), { statusCode: 413 });
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw Object.assign(new Error('El cuerpo debe ser JSON válido.'), { statusCode: 400 }); }
}

const server = createServer(async (request, response) => {
  const origin = request.headers.origin;
  if (origin && !ALLOWED_ORIGINS.has(origin)) { send(response, 403, { error: 'Origen no autorizado.' }); return; }
  if (request.method === 'OPTIONS') { send(response, 204, null, origin); return; }
  const path = new URL(request.url || '/', 'http://localhost').pathname;
  if (request.method === 'GET' && path === '/health') { send(response, 200, { ok: true, service: 'promo-colombia-travel-api', configured: Boolean(API_KEY) }, origin); return; }
  if (request.method === 'GET' && path === '/internal/precargar') {
    const url = new URL(request.url || '/', 'http://localhost');
    if (!WARMUP_TOKEN || url.searchParams.get('token') !== WARMUP_TOKEN) { send(response, 403, { error: 'Token inválido.' }, origin); return; }
    const now = Date.now();
    if (now - lastWarmupStart < 55 * 60_000) { send(response, 200, { ok: true, cooldown: true, status: warmupStatus }, origin); return; }
    lastWarmupStart = now;
    warmupStatus = { at: new Date().toISOString(), running: true, results: [] };
    runWarmup()
      .then(results => { warmupStatus = { at: warmupStatus.at, running: false, results }; })
      .catch(() => { warmupStatus = { at: warmupStatus.at, running: false, results: [{ error: true }] }; });
    send(response, 200, { ok: true, started: true }, origin);
    return;
  }
  if (request.method !== 'POST' || path !== '/api/viajes/buscar') { send(response, 404, { error: 'Ruta no encontrada.' }, origin); return; }
  if (rateLimited(request)) { send(response, 429, { error: 'Límite de búsquedas por minuto alcanzado. Intenta más tarde.' }, origin); return; }
  if (!API_KEY) { send(response, 503, { error: 'El backend aún no tiene configurada la clave privada del proveedor.' }, origin); return; }
  try {
    const criteria = normalize(await readBody(request));
    const result = await searchTravel(criteria);
    send(response, 200, result, origin);
  } catch (error) {
    const status = Number.isInteger(error?.statusCode) ? error.statusCode : 502;
    send(response, status, { error: status === 502 ? 'No fue posible obtener tarifas de las fuentes.' : error.message }, origin);
  }
});

server.listen(PORT, '0.0.0.0', () => console.log(`Promo Colombia travel API listening on ${PORT}`));

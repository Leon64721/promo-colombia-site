const form = document.querySelector('#deal-form');
if (form) {
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const current = Number(document.querySelector('#current-price').value);
    const reference = Number(document.querySelector('#reference-price').value);
    const rate = Number(document.querySelector('#exchange-rate').value);
    const shipping = Number(document.querySelector('#shipping').value || 0);
    const importCost = Number(document.querySelector('#import-cost').value || 0);
    const result = document.querySelector('#calc-result');
    if ([current, reference, rate, shipping, importCost].some((n) => !Number.isFinite(n) || n < 0) || reference === 0 || rate === 0) {
      result.textContent = 'Revisa los valores: la referencia y la tasa de conversión deben ser mayores que cero.';
      return;
    }
    const difference = ((reference - current) / reference) * 100;
    const delivered = current * rate + shipping + importCost;
    const formattedTotal = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(delivered);
    const formattedDifference = `${Math.abs(difference).toFixed(1).replace('.', ',')}%`;
    const comparison = difference > 0 ? `${formattedDifference} por debajo de tu referencia` : difference < 0 ? `${formattedDifference} por encima de tu referencia` : 'igual a tu referencia';
    result.textContent = `El precio actual está ${comparison}. Total estimado con los cargos ingresados: ${formattedTotal}. Cifra parcial si falta algún costo.`;
  });
}

let pilotQuote = null;
const offerHost = document.querySelector('#travel-offer');
const feedStatus = document.querySelector('#travel-feed-status');
const formatCOP = (value) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(value);
const formatUSD = (value) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(value);

function addText(parent, tag, className, value) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.textContent = value;
  parent.append(element);
  return element;
}

function renderPilotQuote(quote) {
  const flightTotal = quote.flight.farePerPerson * quote.travelers;
  const hotelCOP = Math.round(quote.hotel.price * quote.exchangeRate.value);
  const total = flightTotal + hotelCOP;
  offerHost.replaceChildren();
  const top = document.createElement('div');
  top.className = 'travel-offer-grid';
  const flight = document.createElement('article');
  flight.className = 'travel-offer-item';
  addText(flight, 'p', 'eyebrow', 'VUELO · IDA Y REGRESO');
  addText(flight, 'h4', '', `${formatCOP(quote.flight.farePerPerson)} por persona`);
  addText(flight, 'p', '', `${quote.flight.provider} · directo · ${quote.travelers} viajeros: estimado ${formatCOP(flightTotal)}. Aviso: el listado por fecha y el resumen actual de ruta mostraron cifras distintas; confirma el precio exacto antes de contar con este total.`);
  const flightLink = addText(flight, 'a', 'travel-source-link', 'Ver tarifa y disponibilidad en Despegar ↗');
  flightLink.href = quote.flight.sourceUrl;
  flightLink.target = '_blank';
  flightLink.rel = 'noopener noreferrer';

  const hotel = document.createElement('article');
  hotel.className = 'travel-offer-item';
  addText(hotel, 'p', 'eyebrow', `HOTEL · ${quote.hotel.nights} NOCHES · ${quote.hotelGuests} ADULTOS`);
  addText(hotel, 'h4', '', `${formatUSD(quote.hotel.price)} · aprox. ${formatCOP(hotelCOP)}`);
  addText(hotel, 'p', '', `${quote.hotel.provider} · total de estancia en USD, convertido con TRM ${formatCOP(quote.exchangeRate.value)} por USD.`);
  const hotelLink = addText(hotel, 'a', 'travel-source-link', 'Ver tarifas y disponibilidad de hoteles ↗');
  hotelLink.href = quote.hotel.sourceUrl;
  hotelLink.target = '_blank';
  hotelLink.rel = 'noopener noreferrer';
  top.append(flight, hotel);
  offerHost.append(top);

  const totalBox = document.createElement('div');
  totalBox.className = 'travel-total-box';
  addText(totalBox, 'span', 'eyebrow', `TOTAL ESTIMADO PARA ${quote.travelers} VIAJEROS`);
  addText(totalBox, 'strong', 'travel-total-value', formatCOP(total));
  addText(totalBox, 'p', '', `${formatCOP(flightTotal)} vuelo + ${formatCOP(hotelCOP)} hotel. TRM ${quote.exchangeRate.value.toLocaleString('es-CO')} COP/USD del ${quote.exchangeRate.observedAt}.`);
  const rateLink = addText(totalBox, 'a', 'travel-source-link', 'Fuente de la TRM ↗');
  rateLink.href = quote.exchangeRate.sourceUrl;
  rateLink.target = '_blank';
  rateLink.rel = 'noopener noreferrer';
  addText(totalBox, 'p', 'travel-total-note', `Observaciones consultadas el ${new Date(`${quote.observedAt}T12:00:00`).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' })}. Precios de referencia sujetos a disponibilidad y confirmación en checkout; no se incluyen equipaje opcional ni cargos no publicados. No hay histórico suficiente para afirmar que sea una promoción.`);
  offerHost.append(totalBox);
  feedStatus.textContent = `2 observaciones · precio por confirmar`;
}

if (offerHost) {
  fetch('travel-pilot.json', { cache: 'no-store' })
    .then((response) => { if (!response.ok) throw new Error('No se pudo cargar la tarifa piloto.'); return response.json(); })
    .then((quote) => { pilotQuote = quote; renderPilotQuote(quote); })
    .catch(() => { feedStatus.textContent = 'Fuente piloto no disponible'; offerHost.textContent = 'No pudimos cargar las observaciones de viaje. Intenta recargar la página.'; });
}

const liveStatus = document.querySelector('#travel-live-status');
const liveButton = document.querySelector('#travel-live-search');
let travelApiBaseUrl = '';
let travelApiReady = false;

function allowedApiBase(value) {
  if (typeof value !== 'string' || !value.trim()) return '';
  try {
    const url = new URL(value.trim());
    const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if (url.protocol !== 'https:' && !(loopback && url.protocol === 'http:')) return '';
    return url.toString().replace(/\/$/, '');
  } catch { return ''; }
}

fetch('travel-api-config.json', { cache: 'no-store' })
  .then(response => { if (!response.ok) throw new Error('No se pudo leer la configuración.'); return response.json(); })
  .then(async config => {
    travelApiBaseUrl = allowedApiBase(config.apiBaseUrl);
    if (!travelApiBaseUrl) {
      if (liveStatus) liveStatus.textContent = 'La API de tarifas aún no está conectada.';
      if (liveButton) liveButton.disabled = true;
      return;
    }
    const health = await fetch(`${travelApiBaseUrl}/health`, { cache: 'no-store' });
    const state = await health.json();
    if (!health.ok) throw new Error('La API de tarifas no respondió correctamente.');
    if (!state.configured) {
      if (liveStatus) liveStatus.textContent = 'API desplegada; falta configurar SERPAPI_API_KEY como secreto en Render para consultar tarifas.';
      if (liveButton) liveButton.disabled = true;
      return;
    }
    travelApiReady = true;
    if (liveButton) liveButton.disabled = false;
    liveStatus.textContent = 'Backend conectado. Puedes consultar tarifas para los criterios seleccionados.';
  })
  .catch(() => {
    travelApiReady = false;
    if (liveButton) liveButton.disabled = true;
    if (liveStatus) liveStatus.textContent = 'No se pudo verificar la API de tarifas; la ficha piloto sigue visible.';
  });

function safeLink(parent, label, value) {
  const link = addText(parent, 'a', 'travel-source-link', label);
  try {
    const url = new URL(value);
    if (url.protocol === 'https:') { link.href = url.toString(); link.target = '_blank'; link.rel = 'noopener noreferrer'; }
    else link.remove();
  } catch { link.remove(); }
}

function renderLiveResults(result) {
  const fragment = document.createDocumentFragment();
  const grid = document.createElement('div');
  grid.className = 'travel-offer-grid';
  const flightCard = document.createElement('article');
  flightCard.className = 'travel-offer-item';
  addText(flightCard, 'p', 'eyebrow', 'VUELOS ACTUALES');
  addText(flightCard, 'p', '', result.flight?.priceLevel ? `Nivel de precio de Google: ${result.flight.priceLevel}. No equivale al historial propio.` : 'Sin evaluación histórica para esta ruta.');
  const flights = result.flight?.offers || [];
  if (result.datePrices?.length > 1) {
    const flexible = document.createElement('div');
    flexible.className = 'travel-offer-grid';
    addText(flexible, 'p', 'guide-index', 'FECHAS COMPARADAS · MÁS BARATO POR FECHA');
    const table = document.createElement('ul');
    table.className = 'date-price-list';
    for (const entry of result.datePrices.slice(0, 7)) {
      const item = document.createElement('li');
      addText(item, 'span', '', `${entry.date}`);
      addText(item, 'strong', '', formatMoney(entry.price, entry.currency));
      table.append(item);
    }
    flexible.append(table);
    fragment.append(flexible);
  }

  if (!flights.length) addText(flightCard, 'p', '', 'La fuente no devolvió vuelos con precio para estos criterios.');
  for (const offer of flights.slice(0, 3)) {
    addText(flightCard, 'h4', '', formatMoney(offer.price, offer.currency));
    addText(flightCard, 'p', '', `${(offer.airlines || []).join(', ') || 'Aerolínea no indicada'} · ${offer.stops === 0 ? 'directo' : Number.isInteger(offer.stops) ? `${offer.stops} escalas` : 'escalas no indicadas'} · total consultado para ${offer.travelers} adultos.`);
    safeLink(flightCard, 'Ver vuelo en Google Flights ↗', offer.sourceUrl);
  }
  const hotelCard = document.createElement('article');
  hotelCard.className = 'travel-offer-item';
  addText(hotelCard, 'p', 'eyebrow', 'HOTELES ACTUALES');
  const hotels = result.hotel?.offers || [];
  if (!hotels.length) addText(hotelCard, 'p', '', 'La fuente no devolvió hoteles con precio para estas fechas y ocupación.');
  for (const offer of hotels.slice(0, 3)) {
    addText(hotelCard, 'h4', '', `${formatMoney(offer.price, offer.currency)}${offer.taxesIncluded ? ' · con impuestos reportados' : ' · impuestos por confirmar'}`);
    addText(hotelCard, 'p', '', `${offer.name} · ${offer.rooms} habitación(es) · ${offer.adults} adultos · estancia completa.`);
    safeLink(hotelCard, 'Ver disponibilidad del alojamiento ↗', offer.sourceUrl);
  }
  grid.append(flightCard, hotelCard);
  fragment.append(grid);
  const totalBox = document.createElement('div');
  totalBox.className = 'travel-total-box';
  addText(totalBox, 'span', 'eyebrow', 'TOTAL DE VUELO + HOTEL');
  if (result.tripTotal && result.tripTotal.currency) {
    addText(totalBox, 'strong', 'travel-total-value', formatMoney(result.tripTotal.amount, result.tripTotal.currency));
    addText(totalBox, 'p', '', `${formatMoney(result.tripTotal.flightAmount, result.tripTotal.currency)} vuelo + ${formatMoney(result.tripTotal.hotelAmount, result.tripTotal.currency)} hotel.`);
  } else {
    addText(totalBox, 'strong', 'travel-total-value', 'No disponible');
  }
  addText(totalBox, 'p', 'travel-total-note', `${result.note || ''} Consulta registrada ${result.observedAt ? new Date(result.observedAt).toLocaleString('es-CO') : ''}.`);
  for (const error of result.errors || []) addText(totalBox, 'p', 'travel-total-note', error.message);
  fragment.append(totalBox);
  offerHost.replaceChildren(fragment);
  feedStatus.textContent = result.cached ? 'Resultado en caché reciente' : 'Consulta completada';
}

function formatMoney(amount, currency) {
  if (!Number.isFinite(amount) || typeof currency !== 'string') return 'Precio no disponible';
  try { return new Intl.NumberFormat('es-CO', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount); }
  catch { return `${amount} ${currency}`; }
}

if (liveButton) {
  liveButton.addEventListener('click', async () => {
    if (!travelApiBaseUrl || !travelApiReady) {
      liveStatus.textContent = travelApiBaseUrl
        ? 'La API está desplegada; falta configurar SERPAPI_API_KEY como secreto en Render.'
        : 'La API de tarifas aún no está conectada.';
      return;
    }
    const flightData = new FormData(document.querySelector('#flight-search-form'));
    const hotelData = new FormData(document.querySelector('#hotel-search-form'));
    const flightAdults = Number(flightData.get('adults'));
    const hotelAdults = Number(hotelData.get('guests'));
    if (flightAdults !== hotelAdults) { liveStatus.textContent = 'El número de viajeros adultos y huéspedes debe coincidir para calcular el total.'; return; }
    liveButton.disabled = true;
    liveStatus.textContent = 'Consultando vuelos y hoteles…';
    feedStatus.textContent = 'Consultando fuentes…';
    try {
      const response = await fetch(`${travelApiBaseUrl}/api/viajes/buscar`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          flight: { origin: flightData.get('origin'), destination: flightData.get('destination'), departure: flightData.get('departure'), returnDate: flightData.get('return'), adults: flightAdults, windowDays: Number(flightData.get('window') || 0) },
          hotel: { destination: hotelData.get('destination'), checkIn: hotelData.get('checkin'), checkOut: hotelData.get('checkout'), adults: hotelAdults, rooms: Number(hotelData.get('rooms')) },
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || `El backend respondió con estado ${response.status}.`);
      renderLiveResults(payload);
      liveStatus.textContent = 'Tarifas recibidas. Revisa condiciones y confirma disponibilidad en cada vendedor.';
    } catch (error) {
      liveStatus.textContent = error instanceof Error ? error.message : 'No se pudieron consultar las tarifas.';
    } finally { liveButton.disabled = false; }
  });
}

for (const id of ['flight-search-form', 'hotel-search-form']) {
  const searchForm = document.querySelector(`#${id}`);
  if (!searchForm) continue;
  searchForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const status = searchForm.querySelector('.travel-search-status');
    if (!pilotQuote) { status.textContent = 'La ficha piloto todavía está cargando. Intenta de nuevo en un momento.'; return; }
    const source = id === 'flight-search-form' ? pilotQuote.flight.sourceUrl : pilotQuote.hotel.sourceUrl;
    window.open(source, '_blank', 'noopener,noreferrer');
    status.textContent = 'Se abrió la fuente externa. Confirma allí fechas, ocupación, precio final y disponibilidad; esta página no envía búsquedas automáticas.';
  });
}

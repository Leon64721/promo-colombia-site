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

for (const id of ['flight-search-form', 'hotel-search-form']) {
  const searchForm = document.querySelector(`#${id}`);
  if (!searchForm) continue;
  searchForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const status = searchForm.querySelector('.travel-search-status');
    status.textContent = 'El proveedor todavía no está conectado. Esta búsqueda no se envió ni se guardó.';
  });
}

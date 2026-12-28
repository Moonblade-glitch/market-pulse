(function () {
  'use strict';
  const currencies = { EUR:'Euro', USD:'US-Dollar', GBP:'Britisches Pfund', CHF:'Schweizer Franken', JPY:'Japanischer Yen', CAD:'Kanadischer Dollar', AUD:'Australischer Dollar', NZD:'Neuseeland-Dollar', SEK:'Schwedische Krone', NOK:'Norwegische Krone', DKK:'Dänische Krone', PLN:'Zloty', CZK:'Tschechische Krone', HKD:'Hongkong-Dollar', SGD:'Singapur-Dollar', CNY:'Renminbi', INR:'Indische Rupie', ZAR:'Rand', MXN:'Mexikanischer Peso' };
  const el = id => document.getElementById(id);
  const codes = Object.keys(currencies);
  const options = codes.map(c => '<option value="' + c + '">' + c + ' · ' + currencies[c] + '</option>').join('');
  el('fx-base').innerHTML = options;
  el('fx-quote').innerHTML = options;
  el('fx-base').value = 'EUR';
  el('fx-quote').value = 'USD';
  let rates = null;
  const fmt = (n, c) => new Intl.NumberFormat('de-DE', { style:'currency', currency:c, minimumFractionDigits:2 }).format(n);
  function reference() {
    const base = el('fx-base').value, quote = el('fx-quote').value;
    return rates && rates[base] && rates[quote] ? rates[quote] / rates[base] : null;
  }
  function render() {
    const base = el('fx-base').value, quote = el('fx-quote').value;
    const buy = Number(el('fx-buy').value), sell = Number(el('fx-sell').value);
    const amount = Math.max(0, Number(el('fx-eur').value) || 0);
    const fee = Math.max(0, Math.min(10, Number(el('fx-fee').value) || 0)) / 100;
    el('fx-amount-label').textContent = 'Startbetrag (' + base + ')';
    el('fx-rate-note').textContent = '1 ' + base + ' = Kurs in ' + quote + '.';
    el('fx-reference').textContent = reference() && base !== quote ? 'Referenzkurs: 1 ' + base + ' = ' + Number(reference().toPrecision(8)).toLocaleString('de-DE', { maximumFractionDigits: 8 }) + ' ' + quote : '';
    el('fx-use-rate').disabled = !reference() || base === quote;
    if (base === quote || !(buy > 0 && sell > 0)) {
      ['fx-start-value','fx-usd-value','fx-end-value','fx-profit','fx-profit-pct'].forEach(id => { el(id).textContent = '—'; });
      el('fx-explanation').textContent = base === quote ? 'Bitte zwei unterschiedliche Währungen wählen.' : 'Bitte Kauf- und Verkaufskurs größer als 0 eintragen.';
      return;
    }
    const foreign = amount * buy * (1-fee), returned = foreign / sell * (1-fee);
    const profit = returned - amount, pct = amount ? profit / amount * 100 : 0;
    const sign = n => n > 0 ? '+' : n < 0 ? '−' : '';
    el('fx-start-value').textContent = fmt(amount, base);
    el('fx-usd-value').textContent = fmt(foreign, quote);
    el('fx-end-value').textContent = fmt(returned, base);
    el('fx-profit').textContent = sign(profit) + fmt(Math.abs(profit), base);
    el('fx-profit-pct').textContent = sign(pct) + Math.abs(pct).toFixed(2).replace('.', ',') + ' %';
    el('fx-profit').classList.toggle('negative', profit < 0);
    el('fx-profit-pct').classList.toggle('negative', pct < 0);
    el('fx-explanation').textContent = profit > 0.000001 ? 'Vorteilhaft für dich in ' + base + '. Der Rücktausch ergibt einen Gewinn inklusive Gebühren.' : profit < -0.000001 ? 'Nachteilig für dich in ' + base + '. Der Rücktausch ergibt einen Verlust inklusive Gebühren.' : 'Der Währungseffekt ist ausgeglichen.';
  }
  async function load() {
    let cached;
    try { cached = JSON.parse(localStorage.getItem('marketPulseFxRatesV1') || 'null'); } catch {}
    if (cached?.rates) rates = cached.rates;
    if (!cached || Date.now() - cached.checked > 86400000) {
      try {
        const response = await fetch('https://api.frankfurter.dev/v1/latest?base=EUR');
        if (!response.ok) throw new Error('HTTP');
        const data = await response.json();
        if (!data.rates || !data.date) throw new Error('Daten');
        cached = { rates: { ...data.rates, EUR:1 }, date:data.date, checked:Date.now() };
        rates = cached.rates;
        try { localStorage.setItem('marketPulseFxRatesV1', JSON.stringify(cached)); } catch {}
      } catch {
        el('fx-rate-status').textContent = cached?.date ? 'Gespeicherte Kurse vom ' + cached.date + ' · Aktualisierung fehlgeschlagen.' : 'Referenzkurse nicht verfügbar. Kurse bitte manuell eingeben.';
        render(); return;
      }
    }
    el('fx-rate-status').textContent = 'Referenzkurse vom ' + cached.date + ' · Frankfurter / Zentralbankkurse, keine Echtzeitkurse.';
    render();
  }
  ['fx-base','fx-quote'].forEach(id => el(id).addEventListener('change', () => {
    el('fx-buy').value = ''; el('fx-sell').value = ''; render();
  }));
  el('fx-use-rate').addEventListener('click', () => {
    const rate = reference();
    if (rate && el('fx-base').value !== el('fx-quote').value) el('fx-sell').value = Number(rate.toPrecision(8));
    render();
  });
  window.MarketPulseFx = { render };
  render();
  if (typeof fetch === 'function') {
    load();
    window.setInterval(load, 86400000);
  }
})();

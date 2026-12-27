(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const money = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  const priceMoney = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 4 });
  const number = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 });
  let transactions = [];
  let generatedAt = null;
  let statusMessage = '';
  let filingsRead = 0;
  let filingsSkipped = 0;
  let indexedDates = [];
  let indexErrors = [];
  let visibleLimit = 100;

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  }
  function displayDate(value) {
    if (!value) return '—';
    const parsed = new Date(`${value}T00:00:00Z`);
    return Number.isNaN(parsed.getTime()) ? '—' : new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeZone: 'UTC' }).format(parsed);
  }
  function visibleRows() {
    const selectedType = $('insider-type')?.value || 'all';
    const period = $('insider-period')?.value || '30';
    const query = ($('insider-search')?.value || '').trim().toLocaleLowerCase('de-DE');
    const cutoff = period === 'all' ? null : Date.now() - Number(period) * 86400000;
    return transactions.filter((row) => {
      if (selectedType !== 'all' && row.code !== selectedType) return false;
      if (cutoff && new Date(`${row.transactionDate}T23:59:59Z`).getTime() < cutoff) return false;
      if (query && !`${row.company} ${row.symbol} ${row.insider} ${row.role}`.toLocaleLowerCase('de-DE').includes(query)) return false;
      return true;
    }).sort((a, b) => ($('insider-sort')?.value === 'value'
      ? Number(b.valueUsd || 0) - Number(a.valueUsd || 0) || String(b.transactionDate).localeCompare(String(a.transactionDate))
      : String(b.transactionDate).localeCompare(String(a.transactionDate)) || Number(b.valueUsd || 0) - Number(a.valueUsd || 0)));
  }
  function render() {
    const rows = visibleRows();
    const buys = rows.filter((row) => row.code === 'P');
    const sells = rows.filter((row) => row.code === 'S');
    $('insider-buy-count').textContent = String(buys.length);
    $('insider-buy-value').textContent = money.format(buys.reduce((sum, row) => sum + Number(row.valueUsd || 0), 0));
    $('insider-sell-count').textContent = String(sells.length);
    $('insider-sell-value').textContent = money.format(sells.reduce((sum, row) => sum + Number(row.valueUsd || 0), 0));
    const body = $('insider-rows');
    const more = $('insider-more');
    if (more) {
      more.hidden = rows.length <= visibleLimit;
      more.textContent = `Weitere Zeilen anzeigen (${Math.max(0, rows.length - visibleLimit)} übrig)`;
    }
    if (!rows.length) {
      body.innerHTML = '<tr><td colspan="8" class="empty-table">Für diese Filter wurden keine passenden Käufe oder Verkäufe gefunden.</td></tr>';
    } else {
      body.innerHTML = rows.slice(0, visibleLimit).map((row) => {
        const buy = row.code === 'P';
        const amount = Number(row.valueUsd || 0);
        return `<tr><td class="${buy ? 'insider-buy' : 'insider-sell'}">${buy ? 'Kauf' : 'Verkauf'}<span class="insider-symbol">Code ${escapeHtml(row.code)}${row.formType === '4/A' ? ' · Änderung 4/A' : ''}</span></td><td><span class="insider-company">${escapeHtml(row.company || 'Unbekannt')}</span><span class="insider-symbol">${escapeHtml(row.symbol || 'Ticker n. a.')}</span></td><td>${escapeHtml(row.insider || 'Nicht angegeben')}<span class="insider-symbol">${escapeHtml(row.role || 'Rolle nicht angegeben')}</span></td><td>${displayDate(row.transactionDate)}<span class="insider-symbol">gemeldet ${displayDate(row.filingDate)}</span></td><td>${number.format(Number(row.shares || 0))}</td><td>${row.priceUsd == null ? '—' : priceMoney.format(Number(row.priceUsd))}</td><td>${amount > 0 ? money.format(amount) : '—'}</td><td><a class="insider-sec-link" href="${escapeHtml(row.filingUrl)}" target="_blank" rel="noopener noreferrer">Original ↗</a></td></tr>`;
      }).join('');
    }
    const updated = generatedAt ? new Date(generatedAt) : null;
    $('insider-updated').textContent = updated && !Number.isNaN(updated.getTime()) ? `Zuletzt aktualisiert: ${new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short' }).format(updated)} Uhr` : 'Noch keine SEC-Daten geladen';
    const coverage = indexedDates.length
      ? ` Erfasste SEC-Meldetage: ${displayDate(indexedDates[0])} bis ${displayDate(indexedDates[indexedDates.length - 1])} (${indexedDates.length} Tage).`
      : '';
    const gaps = filingsSkipped || indexErrors.length
      ? ` Noch offen: ${filingsSkipped} Meldungen und ${indexErrors.length} Tagesindizes. Der nächste Lauf versucht es erneut.` : '';
    $('insider-status').textContent = indexedDates.length
      ? `${rows.length} passende Zeilen · ${transactions.length} gelieferte Käufe und Verkäufe.${coverage}${gaps} Ältere Meldetage werden schrittweise ergänzt. Meldedatum und Handelstag können abweichen.`
      : transactions.length
      ? `${rows.length} passende Transaktionszeilen · ${transactions.length} gelieferte Form-4-Transaktionen insgesamt. Aktualisierung über einen täglichen GitHub-Workflow; der SEC-Bericht kann nach dem Geschäftstag erscheinen.`
      : (statusMessage || (filingsRead > 0
        ? `${filingsRead} aktuelle Form-4-Einreichungen geprüft; darin wurden keine passenden nicht-derivativen Käufe oder Verkäufe (P/S) gefunden.${filingsSkipped ? ` ${filingsSkipped} Einreichungen konnten nicht gelesen werden.` : ''}`
        : 'Noch keine SEC-Daten verfügbar. Die Daten werden beim nächsten erfolgreichen täglichen Workflow geladen.'));
  }
  async function loadData(force = false) {
    const button = $('insider-refresh');
    if (button) { button.disabled = true; button.textContent = 'Lade …'; }
    $('insider-status').textContent = 'SEC-Datensatz wird geladen …';
    try {
      const response = await fetch(`data/insider-transactions.json${force ? `?refresh=${Date.now()}` : ''}`, { cache: force ? 'no-store' : 'default' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const payload = await response.json();
      transactions = Array.isArray(payload.transactions) ? payload.transactions : [];
      generatedAt = payload.generatedAt || null;
      statusMessage = payload.statusMessage || '';
      filingsRead = Number(payload.filingsRead) || 0;
      filingsSkipped = Number(payload.filingsSkipped) || 0;
      indexedDates = (Array.isArray(payload.indexedDates) ? payload.indexedDates : [])
        .filter((date) => /^\d{8}$/.test(date)).sort().map((date) => `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}`);
      indexErrors = Array.isArray(payload.indexErrors) ? payload.indexErrors : [];
      render();
    } catch (error) {
      $('insider-status').textContent = `Der aktuelle Datensatz konnte nicht geladen werden (${error.message}). Bitte später erneut versuchen.`;
      $('insider-rows').innerHTML = '<tr><td colspan="8" class="empty-table">SEC-Datensatz derzeit nicht erreichbar.</td></tr>';
    } finally {
      if (button) { button.disabled = false; button.textContent = '↻ Datensatz neu laden'; }
    }
  }
  const resetRows = () => { visibleLimit = 100; render(); };
  ['insider-type', 'insider-period', 'insider-sort'].forEach((id) => $(id)?.addEventListener('change', resetRows));
  $('insider-search')?.addEventListener('input', resetRows);
  $('insider-more')?.addEventListener('click', () => { visibleLimit += 100; render(); });
  $('insider-refresh')?.addEventListener('click', () => loadData(true));
  loadData();

})();

(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const money = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  const number = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 });
  let transactions = [];
  let generatedAt = null;
  let statusMessage = '';
  let filingsRead = 0;
  let filingsSkipped = 0;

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
    if (!rows.length) {
      body.innerHTML = '<tr><td colspan="8" class="empty-table">Für diese Filter wurden keine passenden Käufe oder Verkäufe gefunden.</td></tr>';
    } else {
      body.innerHTML = rows.slice(0, 500).map((row) => {
        const buy = row.code === 'P';
        const amount = Number(row.valueUsd || 0);
        return `<tr><td class="${buy ? 'insider-buy' : 'insider-sell'}">${buy ? 'Kauf' : 'Verkauf'}<span class="insider-symbol">Code ${escapeHtml(row.code)}</span></td><td><span class="insider-company">${escapeHtml(row.company || 'Unbekannt')}</span><span class="insider-symbol">${escapeHtml(row.symbol || 'Ticker n. a.')}</span></td><td>${escapeHtml(row.insider || 'Nicht angegeben')}<span class="insider-symbol">${escapeHtml(row.role || 'Rolle nicht angegeben')}</span></td><td>${displayDate(row.transactionDate)}<span class="insider-symbol">gemeldet ${displayDate(row.filingDate)}</span></td><td>${number.format(Number(row.shares || 0))}</td><td>${row.priceUsd == null ? '—' : money.format(Number(row.priceUsd))}</td><td>${amount > 0 ? money.format(amount) : '—'}</td><td><a class="insider-sec-link" href="${escapeHtml(row.filingUrl)}" target="_blank" rel="noopener noreferrer">Original ↗</a></td></tr>`;
      }).join('');
    }
    const updated = generatedAt ? new Date(generatedAt) : null;
    $('insider-updated').textContent = updated && !Number.isNaN(updated.getTime()) ? `Zuletzt aktualisiert: ${new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short' }).format(updated)} Uhr` : 'Noch keine SEC-Daten geladen';
    $('insider-status').textContent = transactions.length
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
      render();
    } catch (error) {
      $('insider-status').textContent = `Der aktuelle Datensatz konnte nicht geladen werden (${error.message}). Bitte später erneut versuchen.`;
      $('insider-rows').innerHTML = '<tr><td colspan="8" class="empty-table">SEC-Datensatz derzeit nicht erreichbar.</td></tr>';
    } finally {
      if (button) { button.disabled = false; button.textContent = '↻ Datensatz neu laden'; }
    }
  }
  ['insider-type', 'insider-period', 'insider-sort'].forEach((id) => $(id)?.addEventListener('change', render));
  $('insider-search')?.addEventListener('input', render);
  $('insider-refresh')?.addEventListener('click', () => loadData(true));
  loadData();
})();

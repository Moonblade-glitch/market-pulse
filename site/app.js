(() => {
  'use strict';

  const Core = window.MarketPulseCore;
  if (!Core) throw new Error('MarketPulseCore wurde nicht geladen.');
  const $ = (id) => document.getElementById(id);
  // Intentionally keep this stable across 4.x releases: a same-origin GitHub repo reset should not erase the user's browser-local portfolio.
  const STORAGE_KEY = 'marketPulsePortfolioV4';
  const BROKER_HISTORY_STORAGE_KEY = 'marketPulseBrokerHistoryV1';
  const COLORS = ['#9b83ff', '#4fe0a1', '#49d7ed', '#ffb15c', '#ff73b7', '#69aaff', '#d2a6ff', '#8dcf8b', '#e58a76', '#a8b7d5'];
  const EUR = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
  const EUR2 = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const USD2 = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const NUM2 = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  let positionRows = loadPortfolio();
  let positionCounter = 0;
  let csvParsed = null;
  let brokerHistoryParsed = null;
  let brokerHistorySummary = null;
  let portfolioDbPromise = null;
  let portfolioSaveTimer = null;
  let portfolioPage = 0;
  const PORTFOLIO_PAGE_SIZE = 100;
  const CSV_MAX_BYTES = Core.CSV_MAX_BYTES || 50 * 1024 * 1024;
  const CSV_MAX_DATA_ROWS = Core.CSV_MAX_DATA_ROWS || 100000;
  const SECTORS = ['portfolio', 'wealth', 'fx', 'macro', 'intermarket', 'cheatsheets', 'knowledge'];

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  }
  function numberValue(id, fallback = 0) {
    const element = $(id);
    if (!element) return fallback;
    const parsed = Number(String(element.value).replace(',', '.'));
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  function setText(id, value) { const node = $(id); if (node) node.textContent = value; }
  function signed(value, formatter = (n) => NUM2.format(n)) { return `${value > 0 ? '+' : value < 0 ? '−' : ''}${formatter(Math.abs(value))}`; }
  function normalizePortfolioRows(rows) {
    if (!Array.isArray(rows)) return [];
    return rows.filter((row) => row && typeof row === 'object').map((row, i) => ({
      id: String(row.id || `saved-${i}`),
      name: String(row.name || ''),
      currentValue: Math.max(0, Number(row.currentValue) || 0),
      costBasis: row.costBasis === '' || row.costBasis === null || row.costBasis === undefined ? '' : Math.max(0, Number(row.costBasis) || 0),
      targetPct: row.targetPct === '' || row.targetPct === null || row.targetPct === undefined ? '' : Math.max(0, Number(row.targetPct) || 0)
    }));
  }
  function loadPortfolio() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      return normalizePortfolioRows(JSON.parse(raw));
    } catch { return []; }
  }
  function getPortfolioDatabase() {
    if (!window.indexedDB) return Promise.resolve(null);
    if (portfolioDbPromise) return portfolioDbPromise;
    portfolioDbPromise = new Promise((resolve, reject) => {
      const request = window.indexedDB.open('marketPulsePortfolioDB', 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains('portfolioState')) db.createObjectStore('portfolioState', { keyPath: 'key' });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('IndexedDB konnte nicht geöffnet werden.'));
      request.onblocked = () => reject(new Error('Die lokale Datenbank ist durch einen anderen Tab blockiert.'));
    });
    return portfolioDbPromise;
  }
  function readPortfolioFromDatabase(db) {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('portfolioState', 'readonly');
      const request = transaction.objectStore('portfolioState').get('positions');
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error || new Error('Portfolio konnte nicht aus IndexedDB gelesen werden.'));
    });
  }
  function writePortfolioToDatabase(db, rows) {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('portfolioState', 'readwrite');
      transaction.objectStore('portfolioState').put({ key: 'positions', rows, updatedAt: new Date().toISOString() });
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error || new Error('Portfolio konnte nicht in IndexedDB gespeichert werden.'));
      transaction.onabort = () => reject(transaction.error || new Error('Speichern des Portfolios wurde abgebrochen.'));
    });
  }

  function readBrokerHistoryFromDatabase(db) {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('portfolioState', 'readonly');
      const request = transaction.objectStore('portfolioState').get('brokerHistory');
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error || new Error('Transaktionsanalyse konnte nicht aus IndexedDB gelesen werden.'));
    });
  }
  function writeBrokerHistoryToDatabase(db, summary) {
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('portfolioState', 'readwrite');
      transaction.objectStore('portfolioState').put({ key: 'brokerHistory', summary, updatedAt: new Date().toISOString() });
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error || new Error('Transaktionsanalyse konnte nicht gespeichert werden.'));
      transaction.onabort = () => reject(transaction.error || new Error('Speichern der Transaktionsanalyse wurde abgebrochen.'));
    });
  }
  async function persistBrokerHistory() {
    if (!brokerHistorySummary) return;
    try {
      const db = await getPortfolioDatabase();
      if (db) {
        await writeBrokerHistoryToDatabase(db, brokerHistorySummary);
        try { localStorage.setItem(BROKER_HISTORY_STORAGE_KEY, JSON.stringify(brokerHistorySummary)); } catch { /* IndexedDB is primary. */ }
      } else {
        localStorage.setItem(BROKER_HISTORY_STORAGE_KEY, JSON.stringify(brokerHistorySummary));
      }
      setText('broker-history-save-status', 'Nur die zusammengefassten Transaktionsdaten werden lokal in diesem Browser gespeichert. Die Original-CSV wird nicht gespeichert oder übertragen.');
    } catch (error) {
      setText('broker-history-save-status', `Lokales Speichern der Zusammenfassung fehlgeschlagen: ${error.message || 'Speicherlimit erreicht'}.`);
    }
  }
  async function clearBrokerHistoryStorage() {
    brokerHistorySummary = null;
    try { localStorage.removeItem(BROKER_HISTORY_STORAGE_KEY); } catch { /* local storage may be disabled */ }
    try {
      const db = await getPortfolioDatabase();
      if (!db) return;
      await new Promise((resolve, reject) => {
        const transaction = db.transaction('portfolioState', 'readwrite');
        transaction.objectStore('portfolioState').delete('brokerHistory');
        transaction.oncomplete = resolve;
        transaction.onerror = () => reject(transaction.error);
      });
    } catch { /* The visible report is still cleared. */ }
    renderBrokerHistory();
  }
  function loadBrokerHistoryFromLocalStorage() {
    try {
      const raw = localStorage.getItem(BROKER_HISTORY_STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  }

  async function initializePortfolioStorage() {
    const db = await getPortfolioDatabase();
    if (!db) {
      setText('portfolio-save-status', 'Lokale Speicherung in diesem Browser · keine Serverübertragung.');
      brokerHistorySummary = loadBrokerHistoryFromLocalStorage();
      if (brokerHistorySummary?.currency && $('broker-history-currency')) $('broker-history-currency').value = brokerHistorySummary.currency;
      return;
    }
    const record = await readPortfolioFromDatabase(db);
    if (record && Array.isArray(record.rows)) {
      positionRows = normalizePortfolioRows(record.rows);
      setText('portfolio-save-status', `Lokal in diesem Browser gespeichert · IndexedDB · ${positionRows.length.toLocaleString('de-DE')} Positionen.`);
    } else if (positionRows.length) {
      // Migrate holdings from the previous localStorage-based releases without losing existing data.
      await writePortfolioToDatabase(db, positionRows);
      setText('portfolio-save-status', 'Bestehendes Portfolio wurde in den größeren lokalen Browserspeicher übernommen.');
    } else {
      setText('portfolio-save-status', 'Lokale Speicherung in diesem Browser · IndexedDB · keine Serverübertragung.');
    }
    const historyRecord = await readBrokerHistoryFromDatabase(db);
    brokerHistorySummary = historyRecord && historyRecord.summary
      ? historyRecord.summary : loadBrokerHistoryFromLocalStorage();
    if (brokerHistorySummary?.currency && $('broker-history-currency')) $('broker-history-currency').value = brokerHistorySummary.currency;
  }
  async function persistPortfolioNow() {
    const snapshot = positionRows.map(row => ({ ...row }));
    const serialized = JSON.stringify(snapshot);
    try {
      const db = await getPortfolioDatabase();
      if (db) {
        await writePortfolioToDatabase(db, snapshot);
        // Keep a small compatibility mirror for older releases; large portfolios live in IndexedDB only.
        try {
          if (serialized.length <= 750000) localStorage.setItem(STORAGE_KEY, serialized);
          else localStorage.removeItem(STORAGE_KEY);
        } catch { /* IndexedDB remains the primary store if the compatibility mirror exceeds quota. */ }
        setText('portfolio-save-status', `Lokal in diesem Browser gespeichert · IndexedDB · ${snapshot.length.toLocaleString('de-DE')} Positionen.`);
        return;
      }
      if (serialized.length > 2500000) throw new Error('Dieser Browser unterstützt IndexedDB nicht und das Portfolio ist zu groß für localStorage. Bitte einen aktuellen Browser verwenden.');
      localStorage.setItem(STORAGE_KEY, serialized);
      setText('portfolio-save-status', 'Gespeichert in diesem Browser · nicht an einen Server übertragen.');
    } catch (error) {
      // If IndexedDB is unavailable or quota is exhausted, retain a small-portfolio localStorage fallback.
      try {
        if (serialized.length <= 2500000) {
          localStorage.setItem(STORAGE_KEY, serialized);
          setText('portfolio-save-status', 'IndexedDB nicht verfügbar · kleines Portfolio ersatzweise lokal in diesem Browser gespeichert.');
          return;
        }
      } catch { /* Continue to the clear storage warning below. */ }
      setText('portfolio-save-status', `Lokales Speichern fehlgeschlagen: ${error.message || 'Speicherlimit erreicht'}. Die aktuellen Änderungen liegen vorerst nur im geöffneten Tab.`);
    }
  }
  function savePortfolio() {
    if (!window.indexedDB) {
      try {
        const serialized = JSON.stringify(positionRows);
        if (serialized.length > 2500000) throw new Error('Portfolio zu groß für localStorage.');
        localStorage.setItem(STORAGE_KEY, serialized);
        setText('portfolio-save-status', 'Gespeichert in diesem Browser · nicht an einen Server übertragen.');
      } catch {
        setText('portfolio-save-status', 'Lokales Speichern nicht möglich. Verwende einen aktuellen Browser mit IndexedDB-Unterstützung.');
      }
      return;
    }
    setText('portfolio-save-status', 'Änderungen werden lokal gespeichert …');
    if (portfolioSaveTimer) clearTimeout(portfolioSaveTimer);
    portfolioSaveTimer = setTimeout(() => {
      portfolioSaveTimer = null;
      persistPortfolioNow();
    }, 350);
  }
  async function clearStoredPortfolio() {
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* local storage may be disabled */ }
    try {
      const db = await getPortfolioDatabase();
      if (!db) return;
      await new Promise((resolve, reject) => {
        const transaction = db.transaction('portfolioState', 'readwrite');
        transaction.objectStore('portfolioState').delete('positions');
        transaction.oncomplete = resolve;
        transaction.onerror = () => reject(transaction.error);
      });
    } catch { /* UI already confirms the local reset; no server action is involved. */ }
  }
  function newPosition() {
    positionCounter += 1;
    return { id: `p-${Date.now()}-${positionCounter}`, name: '', currentValue: 0, costBasis: '', targetPct: '' };
  }
  function updatePortfolioPager(prefix, totalCount) {
    const pageCount = Math.max(1, Math.ceil(totalCount / PORTFOLIO_PAGE_SIZE));
    setText(`${prefix}-page-status`, totalCount ? `Seite ${portfolioPage + 1} von ${pageCount} · ${totalCount.toLocaleString('de-DE')} Positionen` : 'Keine Positionen');
    const previous = $(`${prefix}-page-prev`);
    const next = $(`${prefix}-page-next`);
    if (previous) previous.disabled = portfolioPage <= 0;
    if (next) next.disabled = portfolioPage >= pageCount - 1;
  }
  function renderPortfolioRows() {
    const body = $('portfolio-rows');
    if (!positionRows.length) {
      portfolioPage = 0;
      body.innerHTML = '<tr><td colspan="5" class="empty-table">Noch keine Positionen angelegt. Klicke auf „Position“.</td></tr>';
      updatePortfolioPager('portfolio', 0);
      return;
    }
    const pageCount = Math.max(1, Math.ceil(positionRows.length / PORTFOLIO_PAGE_SIZE));
    portfolioPage = Math.min(portfolioPage, pageCount - 1);
    const pageRows = positionRows.slice(portfolioPage * PORTFOLIO_PAGE_SIZE, (portfolioPage + 1) * PORTFOLIO_PAGE_SIZE);
    body.innerHTML = pageRows.map((row) => `<tr data-row-id="${escapeHtml(row.id)}">
      <td><input class="position-input" type="text" data-field="name" value="${escapeHtml(row.name)}" placeholder="z. B. MSCI World ETF" aria-label="Name der Position"></td>
      <td><input class="position-input position-number" type="number" min="0" step="0.01" data-field="currentValue" value="${escapeHtml(row.currentValue)}" aria-label="Aktueller Wert in Euro"></td>
      <td><input class="position-input position-number" type="number" min="0" step="0.01" data-field="costBasis" value="${escapeHtml(row.costBasis)}" placeholder="Optional" aria-label="Einstandswert in Euro"></td>
      <td><input class="position-input position-number" type="number" min="0" max="100" step="0.1" data-field="targetPct" value="${escapeHtml(row.targetPct)}" placeholder="Optional" aria-label="Zielgewichtung in Prozent"></td>
      <td><button class="remove-row" type="button" data-remove="${escapeHtml(row.id)}" aria-label="Position entfernen" title="Position entfernen">×</button></td>
    </tr>`).join('');
    updatePortfolioPager('portfolio', positionRows.length);
  }
  function renderPortfolio() {
    const result = Core.calculatePortfolio(positionRows);
    setText('portfolio-total', EUR.format(result.total));
    setText('portfolio-count', String(result.count));
    setText('donut-total', EUR.format(result.total));
    if (result.top && result.top.currentValue > 0) {
      setText('portfolio-top', result.top.name.length > 18 ? `${result.top.name.slice(0, 17)}…` : result.top.name);
      setText('portfolio-top-weight', `${NUM2.format(result.top.currentPct)} % des Portfolios`);
    } else {
      setText('portfolio-top', '—');
      setText('portfolio-top-weight', 'Noch keine Allokation');
    }
    setText('portfolio-top3', result.total > 0 ? `${NUM2.format(result.top3Pct)} %` : '—');
    setText('portfolio-concentration', result.total > 0 ? (result.hhi >= 2500 ? 'Hohe Konzentration' : result.hhi >= 1500 ? 'Mittlere Konzentration' : 'Breit verteilt') : 'Noch keine Daten');

    const invested = result.positions.filter((row) => row.currentValue > 0).sort((a, b) => b.currentValue - a.currentValue);
    const total = invested.reduce((sum, row) => sum + row.currentValue, 0);
    if (total > 0) {
      const visible = invested.slice(0, 20);
      const otherPct = invested.slice(20).reduce((sum, row) => sum + row.currentPct, 0);
      const chartRows = otherPct > 0 ? [...visible, { name: `Weitere Positionen (${invested.length - visible.length})`, currentPct: otherPct }] : visible;
      let cursor = 0;
      const slices = chartRows.map((row, index) => {
        const start = cursor;
        cursor += row.currentPct;
        return `${COLORS[index % COLORS.length]} ${start.toFixed(3)}% ${cursor.toFixed(3)}%`;
      });
      $('portfolio-donut').style.background = `conic-gradient(${slices.join(',')})`;
      $('portfolio-legend').innerHTML = chartRows.map((row, index) => `<div class="legend-item"><i style="background:${COLORS[index % COLORS.length]}"></i><span title="${escapeHtml(row.name)}">${escapeHtml(row.name.length > 24 ? `${row.name.slice(0, 23)}…` : row.name)}</span><b>${NUM2.format(row.currentPct)}%</b></div>`).join('');
    } else {
      $('portfolio-donut').style.background = 'conic-gradient(#2c3850 0 100%)';
      $('portfolio-legend').innerHTML = '<span class="legend-empty">Positionen hinzufügen, um die Verteilung zu sehen.</span>';
    }

    const targetStatus = $('target-status');
    if (!result.hasTargets) {
      targetStatus.className = 'target-status';
      targetStatus.textContent = 'Hinterlege Zielgewichtungen für deine Positionen. Die Summe sollte 100 % ergeben.';
    } else if (!result.targetsComplete) {
      targetStatus.className = 'target-status warning';
      targetStatus.textContent = 'Zielgewichtungen sind noch nicht für alle Positionen hinterlegt. Ergänze die fehlenden Werte.';
    } else if (!result.targetsValid) {
      targetStatus.className = 'target-status warning';
      targetStatus.textContent = `Deine Zielgewichtungen ergeben ${NUM2.format(result.targetSum)} %. Für einen korrekten Rebalancing-Vergleich müssen es 100 % sein.`;
    } else {
      targetStatus.className = 'target-status success';
      targetStatus.textContent = 'Zielgewichtung vollständig: 100 %. Die Tabelle vergleicht deine Zielgewichte mit der aktuellen Gewichtung und – sofern Einstandswerte vollständig sind – mit der hypothetischen Gewichtung bei Break-even.';
    }

    const investmentSummary = $('portfolio-investment-summary');
    if (!result.count) {
      investmentSummary.textContent = 'Trage neben dem aktuellen Marktwert auch den Einstandswert ein, um Gewinn/Verlust und Break-even-Gewichtung zu sehen.';
    } else if (!result.costBasisComplete) {
      investmentSummary.textContent = `Einstandswerte hinterlegt: ${result.costBasisCount} von ${result.count} Positionen. Ergänze alle Einstandswerte, damit Gesamtgewinn/-verlust und Break-even-Gewichtungen vollständig berechnet werden können.`;
    } else {
      const pnlLabel = signed(result.unrealizedPnl, (n) => EUR2.format(n));
      const pctLabel = result.unrealizedPnlPct === null ? 'nicht berechenbar' : `${signed(result.unrealizedPnlPct)} %`;
      investmentSummary.textContent = `Einstandssumme: ${EUR2.format(result.totalCostBasis)} · Unrealisierter Gewinn / Verlust: ${pnlLabel} (${pctLabel}). Break-even bedeutet: Jede Position steht wieder auf ihrem eingegebenen Einstandswert.`;
    }

    const breakEvenStatus = $('breakeven-status');
    if (!result.count) {
      breakEvenStatus.className = 'target-status';
      breakEvenStatus.textContent = 'Lege zunächst Positionen an und trage deren Einstandswerte ein, um den Break-even-Vergleich zu aktivieren.';
    } else if (!result.costBasisComplete) {
      breakEvenStatus.className = 'target-status warning';
      breakEvenStatus.textContent = `Break-even-Vergleich noch nicht vollständig: Einstandswerte für ${result.count - result.costBasisCount} Position${result.count - result.costBasisCount === 1 ? '' : 'en'} fehlen. Ohne vollständige Einstandsdaten wird keine Break-even-Gewichtung vorgetäuscht.`;
    } else if (!result.breakEvenValid) {
      breakEvenStatus.className = 'target-status warning';
      breakEvenStatus.textContent = 'Die Summe der Einstandswerte muss größer als 0 € sein, damit Break-even-Gewichtungen berechnet werden können.';
    } else {
      breakEvenStatus.className = 'target-status success';
      breakEvenStatus.textContent = `Break-even-Szenario vollständig: Gesamt-Einstand ${EUR2.format(result.totalCostBasis)}. Es wird angenommen, dass jede Position genau ihren eigenen Einstandswert erreicht; die Zielgewichtung bleibt unverändert.`;
    }

    const targetBody = $('target-rows');
    const targetRows = result.positions;
    if (!targetRows.length) {
      targetBody.innerHTML = '<tr><td colspan="8" class="empty-table">Noch kein Zielportfolio definiert.</td></tr>';
      updatePortfolioPager('target', 0);
    } else {
      const pageRows = targetRows.slice(portfolioPage * PORTFOLIO_PAGE_SIZE, (portfolioPage + 1) * PORTFOLIO_PAGE_SIZE);
      targetBody.innerHTML = pageRows.map((row) => {
        const target = row.targetPct === null ? null : row.targetPct;
        const currentDeviation = row.currentDeviationPct;
        const breakEvenDeviation = row.breakEvenDeviationPct;
        const currentGap = result.targetsValid ? row.currentRebalanceValue : null;
        const breakEvenGap = result.targetsValid && result.breakEvenValid ? row.breakEvenRebalanceValue : null;
        const width = currentDeviation === null ? 0 : Math.min(100, Math.abs(currentDeviation) * 2.2);
        const deltaClass = value => value === null ? '' : value >= 0 ? 'delta-positive' : 'delta-negative';
        const deltaText = value => value === null ? '—' : `${signed(value)} pp`;
        const moneyText = value => value === null ? '—' : signed(value, (n) => EUR2.format(n));
        return `<tr><td>${escapeHtml(row.name)}</td>
          <td>${NUM2.format(row.currentPct)} %</td>
          <td>${row.breakEvenPct === null ? '—' : `${NUM2.format(row.breakEvenPct)} %`}</td>
          <td>${target === null ? '—' : `${NUM2.format(target)} %`}</td>
          <td class="${deltaClass(currentDeviation)}">${deltaText(currentDeviation)}</td>
          <td class="${deltaClass(breakEvenDeviation)}">${deltaText(breakEvenDeviation)}</td>
          <td class="${deltaClass(currentGap)}">${moneyText(currentGap)}</td>
          <td class="${deltaClass(breakEvenGap)}">${moneyText(breakEvenGap)}</td></tr>`;
      }).join('');
      updatePortfolioPager('target', targetRows.length);
    }
  }


  function guessCsvColumn(headers, kind) {
    const normalized = headers.map(header => header.toLocaleLowerCase('de-DE').replace(/[^a-z0-9äöüß]/g, ''));
    const patterns = {
      name: ['instrument', 'wertpapier', 'bezeichnung', 'security', 'assetname', 'produktname', 'name', 'symbol', 'ticker'],
      value: ['marktwert', 'marketvalue', 'depotwert', 'kurswert', 'positionswert', 'currentvalue', 'wertineur', 'valueeur', 'marketvalueeur'],
      cost: ['einstandswert', 'anschaffungskosten', 'kaufwert', 'costbasis', 'costvalue', 'purchasevalue', 'investedamount', 'investedcapital', 'investiert'],
      target: ['zielgewichtung', 'targetweight', 'targetallocation', 'zielanteil', 'targetpct']
    };
    const exactPriority = patterns[kind];
    let index = normalized.findIndex(header => exactPriority.some(pattern => header === pattern));
    if (index >= 0) return index;
    if (kind === 'value') {
      index = normalized.findIndex(header => /(marktwert|marketvalue|depotwert|kurswert|positionswert|currentvalue|wertineur|valueeur)/.test(header));
    } else if (kind === 'name') {
      index = normalized.findIndex(header => /(instrument|wertpapier|bezeichnung|security|asset|produkt|name|symbol|ticker)/.test(header));
    } else if (kind === 'cost') {
      index = normalized.findIndex(header => /(einstand|anschaffung|kaufwert|costbasis|costvalue|purchasevalue|investedamount|investedcapital|investiert)/.test(header));
    } else if (kind === 'target') {
      index = normalized.findIndex(header => /(zielgewicht|targetweight|targetallocation|zielanteil|targetpct)/.test(header));
    }
    return index;
  }

  function fillCsvSelect(selectId, headers, selectedIndex, allowNone = false, noneLabel = 'Nicht importieren') {
    const select = $(selectId);
    const options = [];
    if (allowNone) options.push(`<option value="-1">${escapeHtml(noneLabel)}</option>`);
    headers.forEach((header, index) => {
      options.push(`<option value="${index}">${escapeHtml(header)}</option>`);
    });
    select.innerHTML = options.join('');
    const fallback = allowNone ? -1 : (headers.length ? 0 : -1);
    select.value = String(selectedIndex >= 0 ? selectedIndex : fallback);
  }

  function getMappedCsvRows() {
    if (!csvParsed) return [];
    const nameIndex = Number($('csv-name-column').value);
    const valueIndex = Number($('csv-value-column').value);
    const costIndex = Number($('csv-cost-column').value);
    const targetIndex = Number($('csv-target-column').value);
    if (!Number.isInteger(nameIndex) || nameIndex < 0 || !Number.isInteger(valueIndex) || valueIndex < 0 || nameIndex === valueIndex) return [];
    const mapped = [];
    for (const cells of csvParsed.rows) {
      const name = String(cells[nameIndex] ?? '').trim().slice(0, 100);
      const currentValue = Core.parseLocalizedNumber(cells[valueIndex]);
      if (!name || currentValue === null || !Number.isFinite(currentValue) || currentValue < 0 || currentValue > 1e12) continue;
      let costBasis = '';
      if (Number.isInteger(costIndex) && costIndex >= 0) {
        const basis = Core.parseLocalizedNumber(cells[costIndex]);
        if (basis !== null && basis >= 0 && basis <= 1e12) costBasis = Math.round(basis * 100) / 100;
      }
      let targetPct = '';
      if (Number.isInteger(targetIndex) && targetIndex >= 0) {
        const target = Core.parseLocalizedNumber(cells[targetIndex]);
        if (target !== null && target >= 0 && target <= 100) targetPct = target;
      }
      mapped.push({ name, currentValue: Math.round(currentValue * 100) / 100, costBasis, targetPct });
    }
    return mapped;
  }


  function guessBrokerCsvColumn(headers, kind) {
    const normalized = headers.map(header => header.toLocaleLowerCase('de-DE')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, ''));
    const patterns = {
      date: ['datum', 'date', 'timestamp', 'transaktionsdatum', 'buchungsdatum', 'tradedate'],
      type: ['transaktionen', 'transaction', 'transactiontype', 'type', 'aktion', 'vorgang', 'buchungsart'],
      isin: ['isin', 'securityid', 'wertpapierkennnummer', 'wkn', 'ticker', 'symbol'],
      name: ['name', 'wertpapier', 'instrument', 'security', 'bezeichnung', 'assetname', 'produktname'],
      amount: ['total', 'betrag', 'amount', 'tradeamount', 'grossamount', 'transaktionswert', 'bruttobetrag'],
      pnl: ['gewinnverlust', 'realisiertergewinnverlust', 'realizedpnl', 'realisedpnl', 'profitloss', 'pnl', 'verkaufsergebnis'],
      net: ['summe', 'netamount', 'netcashflow', 'netproceeds', 'nettobetrag', 'buchungsbetrag']
    };
    const exact = patterns[kind] || [];
    let index = normalized.findIndex(header => exact.includes(header));
    if (index >= 0) return index;
    const contains = {
      date: /(datum|date|timestamp)/,
      type: /(transaktion|transaction|vorgang|buchungsart|aktion)/,
      isin: /(isin|securityid|wkn|ticker|symbol)/,
      name: /(wertpapier|instrument|security|bezeichnung|assetname|produktname|^name$)/,
      amount: /(total|betrag|amount|tradeamount|transaktionswert|bruttobetrag)/,
      pnl: /(gewinnverlust|realisiertergewinn|realizedpnl|realisedpnl|profitloss|pnl|verkaufsergebnis)/,
      net: /(^summe$|netamount|netcashflow|netproceeds|nettobetrag|buchungsbetrag)/
    };
    return normalized.findIndex(header => contains[kind]?.test(header));
  }

  function getMappedBrokerTransactions() {
    if (!brokerHistoryParsed) return [];
    const selected = id => Number($(id).value);
    const dateIndex = selected('broker-date-column');
    const typeIndex = selected('broker-type-column');
    const isinIndex = selected('broker-isin-column');
    const nameIndex = selected('broker-name-column');
    const amountIndex = selected('broker-amount-column');
    const pnlIndex = selected('broker-pnl-column');
    const netIndex = selected('broker-net-column');
    const mapped = [];
    for (const cells of brokerHistoryParsed.rows) {
      const type = typeIndex >= 0 ? String(cells[typeIndex] ?? '').trim() : '';
      const name = nameIndex >= 0 ? String(cells[nameIndex] ?? '').trim().slice(0, 160) : '';
      const isin = isinIndex >= 0 ? String(cells[isinIndex] ?? '').trim().toUpperCase().slice(0, 32) : '';
      const amount = amountIndex >= 0 ? Core.parseLocalizedNumber(cells[amountIndex]) : null;
      if (!type || amount === null || !Number.isFinite(amount)) continue;
      const pnl = pnlIndex >= 0 ? Core.parseLocalizedNumber(cells[pnlIndex]) : null;
      const netAmount = netIndex >= 0 ? Core.parseLocalizedNumber(cells[netIndex]) : null;
      mapped.push({
        date: dateIndex >= 0 ? String(cells[dateIndex] ?? '').trim() : '',
        type, isin, name: name || isin,
        amount, pnl, netAmount
      });
    }
    return mapped;
  }


  function brokerHistoryCurrency() {
    const value = $('broker-history-currency')?.value || brokerHistorySummary?.currency || 'EUR';
    return ['EUR', 'USD', 'GBP', 'CHF'].includes(value) ? value : 'EUR';
  }
  function formatBrokerMoney(value) {
    return new Intl.NumberFormat('de-DE', {
      style: 'currency', currency: brokerHistoryCurrency(),
      minimumFractionDigits: 2, maximumFractionDigits: 2
    }).format(Number(value) || 0);
  }

  function renderBrokerCsvPreview() {
    if (!brokerHistoryParsed) return;
    const mapped = getMappedBrokerTransactions();
    const body = $('broker-history-preview-rows');
    body.innerHTML = mapped.length
      ? mapped.slice(0, 6).map(row => `<tr><td>${escapeHtml(row.date || '—')}</td><td>${escapeHtml(row.type)}</td><td>${escapeHtml(row.name || row.isin || '—')}</td><td>${formatBrokerMoney(Math.abs(row.amount))}</td><td>${row.pnl === null ? '—' : signed(row.pnl, formatBrokerMoney)}</td></tr>`).join('')
      : '<tr><td colspan="5" class="empty-table">Keine Transaktionen erkannt. Bitte die Spaltenzuordnung prüfen.</td></tr>';
    setText('broker-history-preview-status', `${mapped.length.toLocaleString('de-DE')} Transaktionszeilen erkannt. Die Vorschau zeigt maximal sechs Zeilen. Unbekannte Buchungsarten werden in der Auswertung separat als nicht zugeordnet gezählt.`);
    $('broker-history-import-button').disabled = mapped.length === 0;
  }

  function clearBrokerCsvImport() {
    brokerHistoryParsed = null;
    $('broker-history-import-workspace').classList.add('hidden');
    $('broker-history-csv-file').value = '';
    ['broker-date-column','broker-type-column','broker-isin-column','broker-name-column','broker-amount-column','broker-pnl-column','broker-net-column'].forEach(id => { $(id).innerHTML = ''; });
    $('broker-history-import-button').disabled = true;
    $('broker-history-progress').classList.add('hidden');
    $('broker-history-progress-bar').value = 0;
    setText('broker-history-progress-label', '');
    $('broker-history-preview-rows').innerHTML = '<tr><td colspan="5" class="empty-table">Noch keine Vorschau.</td></tr>';
  }

  function updateBrokerHistoryProgress(percent, label) {
    $('broker-history-progress').classList.remove('hidden');
    $('broker-history-progress-bar').value = percent;
    $('broker-history-progress-bar').setAttribute('aria-valuenow', String(percent));
    setText('broker-history-progress-label', `${label} · ${percent} %`);
  }

  async function handleBrokerHistoryFile(fileInput) {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    setText('broker-history-message', '');
    clearBrokerCsvImport();
    if (file.size > CSV_MAX_BYTES) {
      setText('broker-history-message', `Die Datei ist größer als ${Math.round(CSV_MAX_BYTES / (1024 * 1024))} MB.`);
      fileInput.value = '';
      return;
    }
    if (!file.name.toLocaleLowerCase('de-DE').endsWith('.csv') && file.type !== 'text/csv') {
      setText('broker-history-message', 'Bitte wähle eine CSV-Datei aus.');
      fileInput.value = '';
      return;
    }
    try {
      updateBrokerHistoryProgress(0, 'Transaktions-CSV wird lokal gelesen');
      let localText = await readLocalFileAsText(file, percent => updateBrokerHistoryProgress(percent, 'Transaktions-CSV wird lokal gelesen'));
      updateBrokerHistoryProgress(25, 'Datei gelesen · Spalten werden analysiert');
      brokerHistoryParsed = await Core.parseCsvDocumentAsync(localText, {
        maxBytes: CSV_MAX_BYTES, maxDataRows: CSV_MAX_DATA_ROWS, chunkSize: 196608
      }, percent => updateBrokerHistoryProgress(25 + Math.round(percent * 0.75), 'CSV-Daten werden analysiert'));
      localText = '';
      const headers = brokerHistoryParsed.headers;
      fillCsvSelect('broker-date-column', headers, guessBrokerCsvColumn(headers, 'date'), true);
      fillCsvSelect('broker-type-column', headers, guessBrokerCsvColumn(headers, 'type'), true, 'Spalte auswählen');
      fillCsvSelect('broker-isin-column', headers, guessBrokerCsvColumn(headers, 'isin'), true);
      fillCsvSelect('broker-name-column', headers, guessBrokerCsvColumn(headers, 'name'), true);
      fillCsvSelect('broker-amount-column', headers, guessBrokerCsvColumn(headers, 'amount'), true, 'Spalte auswählen');
      fillCsvSelect('broker-pnl-column', headers, guessBrokerCsvColumn(headers, 'pnl'), true);
      fillCsvSelect('broker-net-column', headers, guessBrokerCsvColumn(headers, 'net'), true);
      $('broker-history-import-workspace').classList.remove('hidden');
      renderBrokerCsvPreview();
      updateBrokerHistoryProgress(100, `${brokerHistoryParsed.rows.length.toLocaleString('de-DE')} Datenzeilen gelesen`);
      setText('broker-history-message', 'Die Datei wurde ausschließlich lokal eingelesen. Bis zum Import oder Abbruch liegt sie nur im Arbeitsspeicher dieses Tabs.');
    } catch (error) {
      brokerHistoryParsed = null;
      setText('broker-history-message', error?.message || 'Die CSV-Datei konnte nicht verarbeitet werden.');
      $('broker-history-progress').classList.add('hidden');
    } finally {
      fileInput.value = '';
    }
  }

  function renderBrokerHistory() {
    const report = $('broker-history-report');
    if (!report) return;
    if (!brokerHistorySummary) {
      report.classList.add('hidden');
      setText('broker-history-save-status', 'Noch keine Transaktionshistorie importiert.');
      return;
    }
    const summary = brokerHistorySummary;
    const t = summary.totals || {};
    report.classList.remove('hidden');
    setText('broker-history-transaction-count', (t.buyCount + t.sellCount + t.corporateActionCount + t.interestCount + t.dividendCount + (t.taxOptimizationCount || 0)).toLocaleString('de-DE'));
    setText('broker-history-asset-count', Number(summary.assetCount || 0).toLocaleString('de-DE'));
    setText('broker-history-buy-volume', formatBrokerMoney(t.buyVolume || 0));
    setText('broker-history-sell-volume', formatBrokerMoney(t.sellVolume || 0));
    setText('broker-history-realized-pnl', signed(t.realizedPnl || 0, formatBrokerMoney));
    const pnlNode = $('broker-history-realized-pnl');
    if (pnlNode) pnlNode.classList.toggle('negative', (t.realizedPnl || 0) < 0);
    setText('broker-history-period', summary.periodStart && summary.periodEnd
      ? `${summary.periodStart} bis ${summary.periodEnd}` : 'Zeitraum nicht verfügbar');
    setText('broker-history-other-info', [
      `Netto-Buchungen laut CSV: Käufe ${signed(t.buyNet || 0, formatBrokerMoney)} · Verkäufe ${signed(t.sellNet || 0, formatBrokerMoney)}`,
      t.sellPnlMissing ? `${t.sellPnlMissing} Verkäufe ohne Gewinn/Verlust-Angabe` : '',
      t.corporateActionCount ? `Kapitalmaßnahmen: ${t.corporateActionCount} · Ergebnis ${signed(t.corporateActionPnl || 0, formatBrokerMoney)}` : '',
      t.interestCount ? `Zinsen: ${t.interestCount} · ${signed(t.interestAmount || 0, formatBrokerMoney)}` : '',
      t.dividendCount ? `Dividenden: ${t.dividendCount} · ${signed(t.dividendAmount || 0, formatBrokerMoney)}` : '',
      t.taxOptimizationCount ? `Steueroptimierung: ${t.taxOptimizationCount} · Netto ${signed(t.taxOptimizationNet || 0, formatBrokerMoney)}` : '',
      summary.ignoredCount ? `${summary.ignoredCount} Zeilen nicht als Kauf/Verkauf/Kapitalmaßnahme/Zins/Dividende zugeordnet` : ''
    ].filter(Boolean).join(' · ') || 'Keine weiteren Buchungstypen erkannt.');
    $('broker-history-rows').innerHTML = (summary.assets || []).map(item => `
      <tr>
        <td><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(item.isin || 'Keine ISIN')}</small></td>
        <td>${item.buyCount.toLocaleString('de-DE')}<small>Brutto ${formatBrokerMoney(item.buyVolume)}</small><small>Netto ${signed(item.buyNet, EUR2.format)}</small></td>
        <td>${item.sellCount.toLocaleString('de-DE')}<small>Brutto ${formatBrokerMoney(item.sellVolume)}</small><small>Netto ${signed(item.sellNet, EUR2.format)}</small></td>
        <td class="${item.realizedPnl < 0 ? 'negative' : 'positive'}">${signed(item.realizedPnl, formatBrokerMoney)}<small>${item.sellPnlCount} mit Ergebnis${item.sellPnlMissing ? ` · ${item.sellPnlMissing} ohne Angabe` : ''}</small></td>
        <td>${escapeHtml(item.lastActivity || '—')}</td>
      </tr>`).join('') || '<tr><td colspan="5" class="empty-table">Keine Wertpapiertransaktionen erkannt.</td></tr>';
    const storedAt = summary.importedAt ? new Date(summary.importedAt).toLocaleString('de-DE') : 'unbekannt';
    setText('broker-history-save-status', `Zusammenfassung lokal gespeichert · Import: ${storedAt} · Datei: ${summary.sourceFileName || 'CSV'}. Originaldatei nicht gespeichert.`);
  }

  async function importBrokerHistory() {
    const mapped = getMappedBrokerTransactions();
    if (!mapped.length) return;
    if (brokerHistorySummary && !window.confirm('Die bisherige Transaktionsanalyse durch den neuen CSV-Import ersetzen?')) return;
    const summary = Core.summarizeBrokerTransactions(mapped);
    if (!summary.recognizedCount) {
      setText('broker-history-message', 'Keine unterstützten Buchungsarten erkannt. Prüfe insbesondere die Spalte mit BUY/SELL bzw. Kauf/Verkauf.');
      return;
    }
    summary.sourceFileName = 'Broker-Transaktions-CSV';
    summary.currency = brokerHistoryCurrency();
    summary.importedAt = new Date().toISOString();
    brokerHistorySummary = summary;
    await persistBrokerHistory();
    renderBrokerHistory();
    clearBrokerCsvImport();
    setText('broker-history-message', `Transaktionshistorie ausgewertet: ${summary.recognizedCount.toLocaleString('de-DE')} erkannte Buchungen in ${summary.assetCount.toLocaleString('de-DE')} Wertpapieren. Nur die aggregierte Zusammenfassung wurde lokal gespeichert; die Originaldatei und Einzelzeilen wurden verworfen.`);
  }

  function renderCsvPreview() {
    if (!csvParsed) return;
    const mapped = getMappedCsvRows();
    const body = $('csv-preview-rows');
    if (!mapped.length) {
      body.innerHTML = '<tr><td colspan="4" class="empty-table">Keine passenden Positionen erkannt. Prüfe die Spaltenzuordnung.</td></tr>';
    } else {
      body.innerHTML = mapped.slice(0, 6).map(row => `<tr><td>${escapeHtml(row.name)}</td><td>${EUR2.format(row.currentValue)}</td><td>${row.costBasis === '' ? '—' : EUR2.format(row.costBasis)}</td><td>${row.targetPct === '' ? '—' : `${NUM2.format(row.targetPct)} %`}</td></tr>`).join('');
    }
    setText('csv-preview-status', `${mapped.length} passende Position${mapped.length === 1 ? '' : 'en'} erkannt. Vorschau zeigt maximal sechs Zeilen. Übernommen werden nur die ausgewählten Spalten für Name, Marktwert, optionalen Einstandswert und Zielgewichtung.`);
    $('csv-import-button').disabled = mapped.length === 0;
  }

  function clearCsvImport() {
    csvParsed = null;
    $('csv-import-workspace').classList.add('hidden');
    $('portfolio-csv-file').value = '';
    $('csv-name-column').innerHTML = '';
    $('csv-value-column').innerHTML = '';
    $('csv-target-column').innerHTML = '';
    $('csv-cost-column').innerHTML = '';
    $('csv-import-button').disabled = true;
    const progress = $('csv-import-progress');
    if (progress) progress.classList.add('hidden');
    const progressBar = $('csv-import-progress-bar');
    if (progressBar) progressBar.value = 0;
    setText('csv-import-progress-label', '');
    $('csv-preview-rows').innerHTML = '<tr><td colspan="4" class="empty-table">Noch keine Vorschau.</td></tr>';
  }

  function updateCsvProgress(percent, label) {
    const progress = $('csv-import-progress');
    const bar = $('csv-import-progress-bar');
    if (progress) progress.classList.remove('hidden');
    if (bar) {
      bar.value = percent;
      bar.setAttribute('aria-valuenow', String(percent));
    }
    setText('csv-import-progress-label', `${label} · ${percent} %`);
  }

  function readLocalFileAsText(file, onProgress) {
    return new Promise((resolve, reject) => {
      if (typeof FileReader === 'undefined') {
        file.text().then(resolve, reject);
        return;
      }
      const reader = new FileReader();
      reader.onprogress = event => {
        if (event.lengthComputable) onProgress(Math.min(25, Math.round(event.loaded / event.total * 25)));
      };
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(reader.error || new Error('Die lokale CSV-Datei konnte nicht gelesen werden.'));
      reader.onabort = () => reject(new Error('Das Lesen der CSV-Datei wurde abgebrochen.'));
      reader.readAsText(file, 'UTF-8');
    });
  }

  async function handleCsvFile(fileInput) {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    setText('csv-import-message', '');
    clearCsvImport();
    if (file.size > CSV_MAX_BYTES) {
      setText('csv-import-message', `Die Datei ist größer als ${Math.round(CSV_MAX_BYTES / (1024 * 1024))} MB. Bitte wähle eine kleinere CSV-Datei.`);
      fileInput.value = '';
      return;
    }
    if (!file.name.toLocaleLowerCase('de-DE').endsWith('.csv') && file.type !== 'text/csv') {
      setText('csv-import-message', 'Bitte wähle eine CSV-Datei aus.');
      fileInput.value = '';
      return;
    }
    try {
      updateCsvProgress(0, 'CSV-Datei wird lokal gelesen');
      let localText = await readLocalFileAsText(file, percent => updateCsvProgress(percent, 'CSV-Datei wird lokal gelesen'));
      updateCsvProgress(25, 'Datei gelesen · CSV wird analysiert');
      csvParsed = await Core.parseCsvDocumentAsync(localText, {
        maxBytes: CSV_MAX_BYTES,
        maxDataRows: CSV_MAX_DATA_ROWS,
        chunkSize: 196608
      }, percent => updateCsvProgress(25 + Math.round(percent * 0.75), 'CSV-Daten werden analysiert'));
      localText = '';
      fillCsvSelect('csv-name-column', csvParsed.headers, guessCsvColumn(csvParsed.headers, 'name'), true, 'Spalte auswählen');
      fillCsvSelect('csv-value-column', csvParsed.headers, guessCsvColumn(csvParsed.headers, 'value'), true, 'Spalte auswählen');
      fillCsvSelect('csv-cost-column', csvParsed.headers, guessCsvColumn(csvParsed.headers, 'cost'), true);
      fillCsvSelect('csv-target-column', csvParsed.headers, guessCsvColumn(csvParsed.headers, 'target'), true);
      $('csv-import-workspace').classList.remove('hidden');
      renderCsvPreview();
      updateCsvProgress(100, `${csvParsed.rows.length.toLocaleString('de-DE')} Datenzeilen gelesen`);
      setText('csv-import-message', 'Die Datei wurde lokal eingelesen. Der Import bleibt bis zur Übernahme oder zum Abbruch im Arbeitsspeicher dieses Tabs.');
    } catch (error) {
      csvParsed = null;
      const message = error && error.message ? error.message : 'Die CSV-Datei konnte nicht verarbeitet werden.';
      setText('csv-import-message', message);
      const progress = $('csv-import-progress');
      if (progress) progress.classList.add('hidden');
    } finally {
      // Clear the file picker reference after reading; parsed rows remain only in memory until import/cancel.
      fileInput.value = '';
    }
  }

  function importCsvPositions() {
    const mapped = getMappedCsvRows();
    if (!mapped.length) return;
    if (!window.confirm(`${mapped.length} Position${mapped.length === 1 ? '' : 'en'} zum bestehenden Portfolio hinzufügen? Bestehende Positionen bleiben erhalten.`)) return;
    for (const row of mapped) {
      const item = newPosition();
      item.name = row.name;
      item.currentValue = row.currentValue;
      item.costBasis = row.costBasis;
      item.targetPct = row.targetPct;
      positionRows.push(item);
    }
    savePortfolio();
    renderPortfolioRows();
    renderPortfolio();
    clearCsvImport();
    setText('csv-import-message', `${mapped.length} Position${mapped.length === 1 ? '' : 'en'} übernommen. Die Originaldatei wurde nicht gespeichert; die ausgewählten Portfolio-Werte liegen jetzt wie manuelle Eingaben lokal in diesem Browser.`);
  }

  function activateSectorFromHash() {
    const hash = window.location && typeof window.location.hash === 'string' ? window.location.hash.slice(1) : '';
    const activeSector = SECTORS.includes(hash) ? hash : null;
    if (document.body && document.body.classList) { document.body.classList.add('js-ready'); document.body.classList.toggle('sector-open', Boolean(activeSector)); }
    const featureGrid = $('feature-grid');
    if (featureGrid) featureGrid.classList.toggle('hidden', Boolean(activeSector));
    SECTORS.forEach(id => {
      const section = $(id);
      if (section) section.classList.toggle('active', id === activeSector);
    });
    if (typeof document.querySelectorAll === 'function') {
      document.querySelectorAll('[data-sector]').forEach(link => {
        const isCurrent = link.dataset.sector === activeSector;
        if (isCurrent) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
      });
      document.querySelectorAll('[data-overview]').forEach(link => {
        if (!activeSector) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
      });
    }
  }

  function drawCompoundChart(series, years) {
    const container = $('compound-chart');
    const width = 920, height = 265, left = 76, right = 22, top = 18, bottom = 38;
    const plotW = width - left - right, plotH = height - top - bottom;
    const maxValue = Math.max(1, ...series.flatMap((s) => s.result.points.map((p) => p.value)));
    const y = (value) => top + plotH - (value / maxValue) * plotH;
    const x = (year) => left + (year / years) * plotW;
    const grid = Array.from({ length: 5 }, (_, i) => {
      const value = maxValue * i / 4;
      const yy = y(value);
      const label = value >= 1e6 ? `${(value / 1e6).toFixed(1).replace('.', ',')} Mio.` : value >= 1000 ? `${Math.round(value / 1000)} Tsd.` : Math.round(value).toString();
      return `<line x1="${left}" y1="${yy}" x2="${width - right}" y2="${yy}" stroke="rgba(165,180,210,.13)" stroke-width="1"/><text x="${left - 10}" y="${yy + 4}" text-anchor="end" fill="#8190aa" font-size="10">${label}</text>`;
    }).join('');
    const tickYears = [...new Set([0, Math.round(years / 4), Math.round(years / 2), Math.round(years * 3 / 4), years])];
    const xTicks = tickYears.map((year) => `<line x1="${x(year)}" y1="${top}" x2="${x(year)}" y2="${height - bottom}" stroke="rgba(165,180,210,.07)"/><text x="${x(year)}" y="${height - 13}" text-anchor="middle" fill="#8190aa" font-size="10">${year} J.</text>`).join('');
    const paths = series.map((item) => {
      const points = item.result.points.map((point) => `${x(point.year)},${y(point.value)}`).join(' ');
      return `<polyline points="${points}" fill="none" stroke="${item.color}" stroke-width="${item.name === 'Basis' ? 3.2 : 2.2}" stroke-linecap="round" stroke-linejoin="round" ${item.name === 'Basis' ? '' : 'stroke-dasharray="6 5"'}/>`;
    }).join('');
    container.innerHTML = `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Drei Vermögensszenarien über ${years} Jahre">
      ${grid}${xTicks}${paths}<text x="${left + plotW / 2}" y="${height - 1}" text-anchor="middle" fill="#7887a1" font-size="9">Laufzeit</text></svg>`;
  }

  function renderCompound() {
    const start = Math.max(0, numberValue('compound-start', 10000));
    const monthly = Math.max(0, numberValue('compound-monthly', 250));
    const annualReturn = Math.max(-50, Math.min(100, numberValue('compound-return', 7)));
    const years = Math.max(1, Math.min(60, Math.round(numberValue('compound-years', 30))));
    const inflation = Math.max(0, Math.min(30, numberValue('compound-inflation', 2))) / 100;
    const scenarioDefs = [
      { name: 'Defensiv', rate: Math.max(-95, annualReturn - 2), color: '#ffb15c' },
      { name: 'Basis', rate: annualReturn, color: '#9b83ff' },
      { name: 'Optimistisch', rate: Math.min(100, annualReturn + 2), color: '#4fe0a1' }
    ];
    const series = scenarioDefs.map((item) => ({ ...item, result: Core.simulateCompound({ startCapital: start, monthlyContribution: monthly, annualReturnPct: item.rate, years }) }));
    const base = series[1].result;
    const realValue = base.finalValue / Math.pow(1 + inflation, years);
    setText('compound-final', EUR.format(base.finalValue));
    setText('compound-real', `Kaufkraft heute bei ${NUM2.format(inflation * 100)} % Inflation: ${EUR.format(realValue)}`);
    setText('compound-invested', EUR.format(base.invested));
    setText('compound-gain', EUR.format(base.gain));
    drawCompoundChart(series, years);
    $('compound-scenario-summary').innerHTML = series.map((item) => `<div class="scenario-result"><span>${item.name} · ${NUM2.format(item.rate)} % p. a.</span><strong>${EUR.format(item.result.finalValue)}</strong><small>Wertzuwachs ${EUR.format(item.result.gain)}</small></div>`).join('');
  }

  function renderFx() {
    const input = {
      eurAmount: Math.max(0, numberValue('fx-eur', 1000)),
      buyRate: numberValue('fx-buy', 1.15),
      sellRate: numberValue('fx-sell', 1.10),
      feePct: Math.max(0, Math.min(10, numberValue('fx-fee', 0)))
    };
    if (input.buyRate <= 0 || input.sellRate <= 0) {
      setText('fx-explanation', 'Bitte gib für Kauf- und Verkaufskurs jeweils einen Wert größer als 0 ein.');
      return;
    }
    const result = Core.convertEurUsd(input);
    setText('fx-start-value', EUR2.format(result.eurStart));
    setText('fx-usd-value', USD2.format(result.usdReceived));
    setText('fx-end-value', EUR2.format(result.eurReturned));
    const profit = $('fx-profit');
    profit.textContent = signed(result.profit, (n) => EUR2.format(n));
    profit.classList.toggle('negative', result.profit < 0);
    const pct = $('fx-profit-pct');
    pct.textContent = signed(result.profitPct, (n) => `${NUM2.format(n)} %`);
    pct.classList.toggle('negative', result.profitPct < 0);
    if (input.sellRate < input.buyRate) {
      setText('fx-explanation', `EUR/USD ist von ${NUM2.format(input.buyRate)} auf ${NUM2.format(input.sellRate)} gefallen (${signed(result.rateMovePct, (n) => `${NUM2.format(n)} %`)}). Der Euro ist schwächer geworden. Dein USD-Guthaben ist beim Rücktausch mehr Euro wert; der reine Währungseffekt beträgt ${signed(result.profitPct, (n) => `${NUM2.format(n)} %`)} nach den eingestellten Gebühren.`);
    } else if (input.sellRate > input.buyRate) {
      setText('fx-explanation', `EUR/USD ist von ${NUM2.format(input.buyRate)} auf ${NUM2.format(input.sellRate)} gestiegen (${signed(result.rateMovePct, (n) => `${NUM2.format(n)} %`)}). Der Euro ist stärker geworden. Dein USD-Guthaben ist beim Rücktausch weniger Euro wert.`);
    } else {
      setText('fx-explanation', input.feePct > 0 ? `Der Wechselkurs ist unverändert. Der Unterschied entsteht nur durch die eingestellten Gebühren von ${NUM2.format(input.feePct)} % je Umtausch.` : 'Der Wechselkurs ist unverändert. Ohne Gebühren entsteht weder ein Währungsgewinn noch ein Währungsverlust.');
    }
  }

  function renderMacro() {
    const result = Core.macroBias({ rates: $('macro-rates').value, inflation: $('macro-inflation').value, growth: $('macro-growth').value });
    const symbols = { up: '↑', down: '↓', flat: '↔' };
    $('macro-results').innerHTML = result.map((item) => `<article class="macro-result"><div class="macro-result-head"><strong>${escapeHtml(item.asset)}</strong><span class="bias ${item.direction}">${symbols[item.direction]} ${item.label}</span></div><p>${escapeHtml(item.notes)}</p></article>`).join('');
  }

  const knowledge = [
    ['Bewertung','KGV / P/E','Aktienkurs geteilt durch Gewinn je Aktie. Zeigt, wie viel Anleger für einen Euro Jahresgewinn bezahlen. Nur zusammen mit Wachstum, Bilanz und Branche sinnvoll.'],
    ['Bewertung','Forward-KGV','Kurs im Verhältnis zum erwarteten Gewinn der nächsten zwölf Monate. Beruht auf Schätzungen und kann bei Gewinnrevisionen schnell kippen.'],
    ['Bewertung','PEG','KGV geteilt durch erwartete Gewinnwachstumsrate. Soll Bewertung und Wachstum verbinden; die Aussage hängt stark vom Prognosezeitraum und der Wachstumsannahme ab.'],
    ['Bewertung','KBV / P/B','Marktkapitalisierung im Verhältnis zum bilanziellen Eigenkapital. Besonders bei Banken und kapitalintensiven Unternehmen relevant; immaterielle Werte können den Vergleich verzerren.'],
    ['Profitabilität','ROE','Eigenkapitalrendite: Jahresüberschuss im Verhältnis zum durchschnittlichen Eigenkapital. Hoher ROE kann auch durch hohe Verschuldung entstehen.'],
    ['Profitabilität','ROIC','Rendite auf das investierte Kapital. Misst, wie effizient ein Unternehmen das eingesetzte Kapital verzinst. Ein ROIC dauerhaft über den Kapitalkosten kann Wert schaffen.'],
    ['Profitabilität','EBITDA-Marge','EBITDA geteilt durch Umsatz. Zeigt die operative Ertragskraft vor Zinsen, Steuern und Abschreibungen; Investitionen und Working Capital fehlen.'],
    ['Bewertung','EV/EBITDA','Unternehmenswert inklusive Nettofinanzschulden im Verhältnis zum EBITDA. Hilft beim Vergleich unterschiedlicher Kapitalstrukturen, ignoriert aber Investitionsbedarf.'],
    ['Cashflow','Free Cash Flow (FCF)','Operativer Cashflow abzüglich Investitionsausgaben. Zeigt, wie viel Geld nach laufendem Geschäft und Investitionen grundsätzlich übrig bleibt.'],
    ['Cashflow','FCF-Rendite','Free Cash Flow geteilt durch Marktkapitalisierung. Setzt den frei verfügbaren Cashflow ins Verhältnis zum Börsenwert.'],
    ['Bilanz','Debt-to-Equity','Verhältnis von Fremdkapital zu Eigenkapital. Hohe Werte können auf größere finanzielle Hebelwirkung und höhere Zins-/Refinanzierungsrisiken hindeuten.'],
    ['Bilanz','Net Debt / EBITDA','Nettoverschuldung geteilt durch EBITDA. Grobe Kennzahl zur Schuldentragfähigkeit; bei Banken und stark zyklischen Firmen nur eingeschränkt aussagekräftig.'],
    ['Dividende','Dividendenrendite','Jährliche Dividende je Aktie geteilt durch Aktienkurs. Eine hohe Rendite ist nicht automatisch attraktiv; der Kurs kann wegen erwarteter Probleme gefallen sein.'],
    ['Dividende','Ausschüttungsquote','Ausgeschüttete Dividende im Verhältnis zum Gewinn oder Cashflow. Zeigt, welcher Anteil ausgeschüttet wird und wie viel im Unternehmen bleibt.'],
    ['Rendite','CAGR','Annualisierte Wachstumsrate über einen Zeitraum. Glättet den Weg zwischen Anfangs- und Endwert und zeigt nicht die zwischenzeitliche Volatilität.'],
    ['Risiko','Volatilität','Statistische Schwankungsbreite von Renditen, oft als annualisierte Standardabweichung. Sie misst Schwankung, nicht die Richtung oder das maximale Verlustrisiko.'],
    ['Risiko','Maximum Drawdown','Größter prozentualer Rückgang von einem zwischenzeitlichen Hoch bis zum folgenden Tief. Zeigt die tiefste historische Verlustphase einer Zeitreihe.'],
    ['Risiko','Sharpe Ratio','Überschussrendite gegenüber dem risikofreien Zins geteilt durch Volatilität. Höher bedeutet mehr Rendite je Einheit Schwankung – abhängig vom Zeitraum und Vergleich.'],
    ['Makro','Nominalzins','Vertraglicher oder ausgewiesener Zins ohne Abzug der Inflation. Die reale Kaufkraftentwicklung kann deutlich davon abweichen.'],
    ['Makro','Realzins / Realrendite','Nominalzins abzüglich Inflation beziehungsweise Inflationserwartung. Näherungsweise zeigt er, wie sich die Kaufkraft eines verzinsten Betrags entwickelt.'],
    ['Makro','Yield Curve / Zinskurve','Stellt Renditen von Anleihen gleicher Bonität über verschiedene Laufzeiten dar. Eine inverse Kurve wird häufig als Rezessionswarnsignal beobachtet, ist aber keine sichere Prognose.'],
    ['Makro','Credit Spread','Renditeaufschlag eines Unternehmens- oder Hochzinsanleihe-Segments gegenüber einer vergleichbaren Staatsanleihe. Steigende Spreads signalisieren oft höhere wahrgenommene Kreditrisiken.'],
    ['Fonds','TER','Laufende Gesamtkostenquote eines Fonds pro Jahr. Sie deckt nicht sämtliche Handelskosten oder die tatsächliche Tracking Difference ab.'],
    ['Fonds','Tracking Difference','Abweichung der Fondsrendite von der Rendite des Vergleichsindex über einen Zeitraum. Enthält die Wirkung von Kosten, Steuern, Replikation und Wertpapierleihe.']
  ];

  function renderKnowledge(filter = '') {
    const query = filter.trim().toLocaleLowerCase('de-DE');
    const items = knowledge.filter((item) => item.join(' ').toLocaleLowerCase('de-DE').includes(query));
    $('knowledge-grid').innerHTML = items.map(([group, title, description]) => `<article class="knowledge-card"><span class="knowledge-group">${escapeHtml(group.toUpperCase())}</span><h3>${escapeHtml(title)}</h3><p>${escapeHtml(description)}</p></article>`).join('');
    $('knowledge-empty').classList.toggle('hidden', items.length > 0);
  }

  function bindEvents() {
    $('add-position').addEventListener('click', () => {
      positionRows.push(newPosition());
      portfolioPage = Math.floor((positionRows.length - 1) / PORTFOLIO_PAGE_SIZE);
      savePortfolio(); renderPortfolioRows(); renderPortfolio();
      const inputs = $('portfolio-rows').querySelectorAll('input[data-field="name"]');
      if (inputs.length) inputs[inputs.length - 1].focus();
    });
    [['portfolio-page-prev', -1], ['portfolio-page-next', 1], ['target-page-prev', -1], ['target-page-next', 1]].forEach(([id, direction]) => {
      const button = $(id);
      if (button) button.addEventListener('click', () => {
        const pageCount = Math.max(1, Math.ceil(positionRows.length / PORTFOLIO_PAGE_SIZE));
        portfolioPage = Math.max(0, Math.min(pageCount - 1, portfolioPage + direction));
        renderPortfolioRows();
        renderPortfolio();
      });
    });
    $('clear-portfolio').addEventListener('click', () => {
      if (!positionRows.length) return;
      if (!window.confirm('Alle lokal gespeicherten Portfolio-Positionen löschen?')) return;
      positionRows = [];
      portfolioPage = 0;
      clearStoredPortfolio();
      renderPortfolioRows(); renderPortfolio();
      setText('portfolio-save-status', 'Lokales Portfolio wurde zurückgesetzt.');
    });
    $('portfolio-csv-file').addEventListener('change', async (event) => { await handleCsvFile(event.target); });
    ['csv-name-column', 'csv-value-column', 'csv-cost-column', 'csv-target-column'].forEach(id => $(id).addEventListener('change', renderCsvPreview));
    $('broker-history-csv-file').addEventListener('change', async (event) => { await handleBrokerHistoryFile(event.target); });
    ['broker-date-column','broker-type-column','broker-isin-column','broker-name-column','broker-amount-column','broker-pnl-column','broker-net-column'].forEach(id => $(id).addEventListener('change', renderBrokerCsvPreview));
    $('broker-history-import-button').addEventListener('click', importBrokerHistory);
    $('broker-history-currency').addEventListener('change', async () => {
      if (brokerHistorySummary) {
        brokerHistorySummary.currency = brokerHistoryCurrency();
        await persistBrokerHistory();
        renderBrokerHistory();
      }
      renderBrokerCsvPreview();
    });
    $('broker-history-cancel-button').addEventListener('click', () => { clearBrokerCsvImport(); setText('broker-history-message', 'Import abgebrochen. Es wurden keine CSV-Daten übernommen.'); });
    $('broker-history-clear-button').addEventListener('click', async () => {
      if (!brokerHistorySummary || !window.confirm('Die lokal gespeicherte Transaktionsanalyse löschen?')) return;
      await clearBrokerHistoryStorage();
      setText('broker-history-message', 'Transaktionsanalyse lokal gelöscht.');
    });
    $('csv-import-button').addEventListener('click', importCsvPositions);
    $('csv-cancel-button').addEventListener('click', () => { clearCsvImport(); setText('csv-import-message', 'Import abgebrochen. Es wurden keine CSV-Daten übernommen.'); });
    $('portfolio-rows').addEventListener('input', (event) => {
      const input = event.target.closest('input[data-field]');
      if (!input) return;
      const row = positionRows.find((item) => item.id === input.closest('tr')?.dataset.rowId);
      if (!row) return;
      const field = input.dataset.field;
      if (field === 'name') row.name = input.value;
      if (field === 'currentValue') row.currentValue = Math.max(0, Number(input.value) || 0);
      if (field === 'costBasis') row.costBasis = input.value === '' ? '' : Math.max(0, Number(input.value) || 0);
      if (field === 'targetPct') row.targetPct = input.value === '' ? '' : Math.max(0, Math.min(100, Number(input.value) || 0));
      savePortfolio(); renderPortfolio();
    });
    $('portfolio-rows').addEventListener('click', (event) => {
      const button = event.target.closest('button[data-remove]');
      if (!button) return;
      positionRows = positionRows.filter((row) => row.id !== button.dataset.remove);
      savePortfolio(); renderPortfolioRows(); renderPortfolio();
    });

    ['compound-start', 'compound-monthly', 'compound-return', 'compound-years', 'compound-inflation'].forEach((id) => $(id).addEventListener('input', renderCompound));
    ['fx-eur', 'fx-buy', 'fx-sell', 'fx-fee'].forEach((id) => $(id).addEventListener('input', renderFx));
    ['macro-rates', 'macro-inflation', 'macro-growth'].forEach((id) => $(id).addEventListener('change', renderMacro));
    $('knowledge-search').addEventListener('input', (event) => renderKnowledge(event.target.value));

    if (typeof document.querySelectorAll === 'function') {
      document.querySelectorAll('a[data-sector]').forEach(link => link.addEventListener('click', event => {
        event.preventDefault();
        const sector = link.dataset.sector;
        if (!SECTORS.includes(sector)) return;
        window.location.hash = `#${sector}`;
        activateSectorFromHash();
        const section = $(sector);
        if (section && typeof section.scrollIntoView === 'function') section.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }));
      document.querySelectorAll('a[data-overview]').forEach(link => link.addEventListener('click', event => {
        event.preventDefault();
        window.location.hash = '#top';
        activateSectorFromHash();
        if (typeof window.scrollTo === 'function') window.scrollTo({ top: 0, behavior: 'smooth' });
      }));
    }
  }

  function finishInit() {
    renderPortfolioRows();
    renderPortfolio();
    renderCompound();
    renderFx();
    renderMacro();
    renderKnowledge();
    renderBrokerHistory();
    bindEvents();
    activateSectorFromHash();
    if (typeof window.addEventListener === 'function') {
      window.addEventListener('hashchange', activateSectorFromHash);
      window.addEventListener('pagehide', () => {
        if (portfolioSaveTimer) {
          clearTimeout(portfolioSaveTimer);
          portfolioSaveTimer = null;
          persistPortfolioNow();
        }
      });
    }
  }

  if (window.indexedDB) {
    initializePortfolioStorage().then(finishInit).catch(error => {
      setText('portfolio-save-status', `IndexedDB nicht verfügbar: ${error.message || 'Lokaler Speicherfehler'}. Kleine Portfolios können weiterhin lokal gespeichert werden.`);
      finishInit();
    });
  } else {
    finishInit();
  }
})();

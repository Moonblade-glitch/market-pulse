(() => {
  'use strict';

  const Core = window.MarketPulseCore;
  if (!Core) throw new Error('MarketPulseCore wurde nicht geladen.');
  const $ = (id) => document.getElementById(id);
  // Intentionally keep this stable across 4.x releases: a same-origin GitHub repo reset should not erase the user's browser-local portfolio.
  const STORAGE_KEY = 'marketPulsePortfolioV4';
  const COLORS = ['#9b83ff', '#4fe0a1', '#49d7ed', '#ffb15c', '#ff73b7', '#69aaff', '#d2a6ff', '#8dcf8b', '#e58a76', '#a8b7d5'];
  const EUR = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
  const EUR2 = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const USD2 = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const NUM2 = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const ACTIVE_DEPOT_KEY = 'marketPulseActiveDepotV1';
  const TRADES_KEY = 'marketPulseStrategyTradesV1';
  const WIKI_KEY = 'marketPulseStrategyWikiV1';
  const WORKSPACE_OWNER_KEY = 'marketPulseWorkspaceOwnerV1';
  let depots = loadDepots();
  let activeDepotId = loadActiveDepotId();
  if (!depots.some(depot => depot.id === activeDepotId)) activeDepotId = depots[0].id;
  let positionRows = activeDepot().positions;
  let strategyTrades = loadCollection(TRADES_KEY, normalizeTrade);
  let strategyWiki = loadCollection(WIKI_KEY, normalizeWikiEntry);
  let positionCounter = 0;
  let cloudUser = null;
  let cloudSaveTimer = null;
  let editingTradeId = null;
  let editingWikiId = null;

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
  function todayISO() { const date = new Date(); const pad = value => String(value).padStart(2, '0'); return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`; }
  function signed(value, formatter = (n) => NUM2.format(n)) { if (value === null || value === undefined) return '—'; return `${value > 0 ? '+' : value < 0 ? '−' : ''}${formatter(Math.abs(value))}`; }
  function loadDepots() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return Core.normalizeDepots(raw ? JSON.parse(raw) : []);
    } catch { return Core.normalizeDepots([]); }
  }
  function loadActiveDepotId() {
    try { return localStorage.getItem(ACTIVE_DEPOT_KEY) || ''; } catch { return ''; }
  }
  function activeDepot() { return depots.find(depot => depot.id === activeDepotId) || depots[0]; }
  function serializeDepots() {
    activeDepot().positions = positionRows;
    return depots;
  }
  function replaceDepots(value, preferredId = '') {
    depots = Core.normalizeDepots(value);
    activeDepotId = depots.some(depot => depot.id === preferredId) ? preferredId : depots[0].id;
    positionRows = activeDepot().positions;
  }
  function renderDepotSelector() {
    $('depot-select').innerHTML = depots.map(depot => `<option value="${escapeHtml(depot.id)}">${escapeHtml(depot.name)}</option>`).join('');
    $('depot-select').value = activeDepotId;
    $('depot-name').value = activeDepot().name;
    $('depot-planned-budget').value = activeDepot().plannedBudget;
    $('depot-current-total').value = activeDepot().currentTotal;
    $('depot-delete').disabled = depots.length <= 1;
  }
  function selectDepot(id) {
    if (!depots.some(depot => depot.id === id)) return;
    serializeDepots();
    activeDepotId = id;
    positionRows = activeDepot().positions;
    saveWorkspaceLocal();
    renderWorkspace();
  }
  function normalizeTrade(row, index = 0) {
    return {
      ...(Array.isArray(row?.transactions) ? { transactions: row.transactions.map(t => ({
        type: t.type === 'sell' ? 'sell' : 'buy', date: String(t.date || ''), price: Number(t.price), quantity: Number(t.quantity)
      })), instrument: row.instrument === 'certificate' ? 'certificate' : 'stock' } : {}),
      id: String(row?.id || `trade-${index}`), asset: String(row?.asset || '').slice(0, 80),
      symbol: String(row?.symbol || '').slice(0, 24), strategy: String(row?.strategy || 'Ohne Strategie').slice(0, 60),
      currency: ['EUR', 'USD', 'GBP', 'CHF'].includes(String(row?.currency || 'EUR').toUpperCase()) ? String(row?.currency || 'EUR').toUpperCase() : 'EUR',
      direction: row?.direction === 'short' ? 'short' : 'long', mode: row?.mode === 'manual' ? 'manual' : 'auto',
      instrument: row?.instrument === 'certificate' ? 'certificate' : 'legacy',
      stake: Math.max(0, Number(row?.stake) || 0),
      leverage: row?.leverage === '' || row?.leverage == null ? '' : Math.max(1, Number(row.leverage) || 1),
      lastLeverage: row?.lastLeverage === '' || row?.lastLeverage == null ? '' : Math.max(1, Number(row.lastLeverage) || 1),
      manualPnl: row?.manualPnl === '' || row?.manualPnl == null ? '' : (Number(row.manualPnl) || 0),
      manualReturn: row?.manualReturn === '' || row?.manualReturn == null ? '' : (Number(row.manualReturn) || 0),
      buyDate: String(row?.buyDate || ''), buyPrice: Math.max(0, Number(row?.buyPrice) || 0), quantity: Math.max(0, Number(row?.quantity) || 0),
      fees: Math.max(0, Number(row?.fees) || 0), sellDate: String(row?.sellDate || ''),
      sellPrice: row?.sellPrice === '' || row?.sellPrice === null || row?.sellPrice === undefined ? '' : Math.max(0, Number(row.sellPrice) || 0),
      notes: String(row?.notes || '').slice(0, 2000)
    };
  }
  function normalizeWikiEntry(row, index = 0) {
    return { id: String(row?.id || `wiki-${index}`), name: String(row?.name || '').slice(0, 60), archived: row?.archived === true, market: String(row?.market || '').slice(0, 60), entry: String(row?.entry || '').slice(0, 1200), exit: String(row?.exit || '').slice(0, 1200), risk: String(row?.risk || '').slice(0, 1200), notes: String(row?.notes || '').slice(0, 2000) };
  }
  function strategyKey(name) { return String(name || '').trim().toLocaleLowerCase(); }
  function availableStrategies() {
    const archived = new Set(strategyWiki.filter(s => s.archived).map(s => strategyKey(s.name)));
    const names = new Map();
    [...strategyWiki.filter(s => !s.archived).map(s => s.name), ...strategyTrades.map(t => t.strategy)].filter(Boolean).forEach(name => {
      const key = strategyKey(name);
      if (key && !archived.has(key) && !names.has(key)) names.set(key, name.trim());
    });
    return [...names.values()].sort((a,b) => a.localeCompare(b, 'de'));
  }
  function archiveStrategy(name) {
    const key = strategyKey(name);
    strategyWiki = strategyWiki.filter(s => strategyKey(s.name) !== key);
    strategyWiki.push(normalizeWikiEntry({ id:'archived-' + Date.now(), name, archived:true }));
  }
  function loadCollection(key, normalizer) {
    try { const raw = localStorage.getItem(key); const parsed = raw ? JSON.parse(raw) : []; return Array.isArray(parsed) ? parsed.filter(row => row && typeof row === 'object').map(normalizer) : []; }
    catch { return []; }
  }
  function saveWorkspaceLocal() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(serializeDepots()));
      localStorage.setItem(ACTIVE_DEPOT_KEY, activeDepotId);
      localStorage.setItem(TRADES_KEY, JSON.stringify(strategyTrades));
      localStorage.setItem(WIKI_KEY, JSON.stringify(strategyWiki));
      return true;
    } catch { return false; }
  }
  function savePortfolio() {
    const saved = saveWorkspaceLocal();
    setText('portfolio-save-status', saved ? (cloudUser ? 'Wunschdepot lokal gespeichert · Cloud-Synchronisierung läuft.' : 'Wunschdepot lokal in diesem Browser gespeichert · noch nicht mit einem Konto synchronisiert.') : 'Lokale Speicherung ist in diesem Browser deaktiviert.');
    queueCloudSave();
  }
  function saveTrades() {
    const saved = saveWorkspaceLocal();
    setText('trade-save-status', saved ? (cloudUser ? 'Änderungen lokal gespeichert · Cloud-Synchronisierung läuft.' : 'Trades und Strategien lokal in diesem Browser gespeichert · noch nicht mit einem Konto synchronisiert.') : 'Lokale Speicherung ist in diesem Browser deaktiviert.');
    queueCloudSave();
  }
  function setStorageLabel(text, cloud = false) {
    const node = $('storage-state');
    if (!node) return;
    node.innerHTML = `<i></i> ${escapeHtml(text)}`;
    node.classList.toggle('cloud-state', cloud);
  }
  function queueCloudSave() {
    if (!cloudUser || !window.MarketPulseAuth?.client) return;
    if (cloudSaveTimer) window.clearTimeout(cloudSaveTimer);
    cloudSaveTimer = window.setTimeout(() => { syncWorkspaceToCloud(); }, 650);
  }
  async function syncWorkspaceToCloud() {
    if (!cloudUser || !window.MarketPulseAuth?.client) return;
    const client = window.MarketPulseAuth.client;
    const payload = { user_id: cloudUser.id, portfolio: serializeDepots(), strategy_trades: strategyTrades, strategy_wiki: strategyWiki, updated_at: new Date().toISOString() };
    const { error } = await client.from('user_workspaces').upsert(payload, { onConflict: 'user_id' });
    if (error) {
      setStorageLabel('CLOUD-SYNC FEHLER', false);
      setText('trade-save-status', `Lokale Daten sind gespeichert. Cloud-Synchronisierung fehlgeschlagen: ${error.message}`);
      return;
    }
    try { localStorage.setItem(WORKSPACE_OWNER_KEY, cloudUser.id); } catch { /* local browser storage may be disabled */ }
    setStorageLabel('KONTO SYNCHRONISIERT', true);
    setText('trade-save-status', 'Deine Trades, Strategien und dein Wunschdepot sind mit deinem Konto synchronisiert.');
    setText('portfolio-save-status', 'Dein Wunschdepot ist mit deinem Konto synchronisiert.');
  }
  function renderWorkspace() {
    renderDepotSelector(); renderPortfolioRows(); renderPortfolio(); renderTrades(); renderWiki();
  }
  async function loadCloudWorkspace(user) {
    if (!user || !window.MarketPulseAuth?.client) return;
    setStorageLabel('KONTO WIRD GELADEN', false);
    let localOwner = null;
    try { localOwner = localStorage.getItem(WORKSPACE_OWNER_KEY); } catch { /* local storage may be disabled */ }
    if (localOwner && localOwner !== user.id) {
      replaceDepots([]); strategyTrades = []; strategyWiki = []; saveWorkspaceLocal(); renderWorkspace();
    }
    const { data, error } = await window.MarketPulseAuth.client.from('user_workspaces')
      .select('portfolio,strategy_trades,strategy_wiki,updated_at').eq('user_id', user.id).maybeSingle();
    if (error) {
      setStorageLabel('CLOUD NICHT VERFÜGBAR', false);
      setText('auth-status', `Anmeldung funktioniert, aber die Datenbank ist noch nicht eingerichtet: ${error.message}`);
      return;
    }
    if (data) {
      replaceDepots(data.portfolio, activeDepotId);
      strategyTrades = Array.isArray(data.strategy_trades) ? data.strategy_trades.map(normalizeTrade) : [];
      strategyWiki = Array.isArray(data.strategy_wiki) ? data.strategy_wiki.map(normalizeWikiEntry) : [];
      saveWorkspaceLocal();
      try { localStorage.setItem(WORKSPACE_OWNER_KEY, user.id); } catch { /* local storage may be disabled */ }
      renderWorkspace();
      setStorageLabel('KONTO SYNCHRONISIERT', true);
      setText('trade-save-status', 'Deine persönlichen Daten wurden aus deinem Konto geladen.');
      if (!data.portfolio?.some?.(row => row?.type === 'market-pulse-depot-v1' && row.weightModel === 2)) queueCloudSave();
    } else {
      await syncWorkspaceToCloud();
    }
  }
  function newPosition() {
    positionCounter += 1;
    return { id: `p-${Date.now()}-${positionCounter}`, name: '', actualValue: '', currentPct: '', targetPct: '', plannedValue: 0 };
  }
  function renderPortfolioRows() {
    const body = $('portfolio-rows');
    if (!positionRows.length) {
      body.innerHTML = '<tr><td colspan="5" class="empty-table">Noch keine Positionen angelegt. Klicke auf „Baustein“.</td></tr>';
      return;
    }
    body.innerHTML = positionRows.map(row => `<tr data-row-id="${escapeHtml(row.id)}">
      <td><input class="position-input" type="text" data-field="name" value="${escapeHtml(row.name)}" placeholder="Aktie oder ETF" aria-label="Name der Position"></td>
      <td><input class="position-input position-number" type="number" min="0" max="1000000000" step="any" data-field="actualValue" value="${escapeHtml(row.actualValue ?? '')}" placeholder="Euro" aria-label="Aktueller Positionswert in Euro"></td>
      <td><input class="position-input position-number" type="number" min="0" max="100" step="any" data-field="currentPct" readonly placeholder="Ist %" aria-label="Berechnetes Ist-Gewicht in Prozent"></td>
      <td><input class="position-input position-number" type="number" min="0" max="100" step="any" data-field="targetPct" value="${escapeHtml(row.targetPct)}" placeholder="Ziel %" aria-label="Zielgewicht in Prozent"></td>
      <td><button class="remove-row" type="button" data-remove="${escapeHtml(row.id)}" aria-label="Position entfernen">×</button></td></tr>`).join('');
  }

  function renderPortfolio() {
    const result = Core.calculatePlan(positionRows, activeDepot().plannedBudget);
    const totalInput = $('depot-current-total');
    totalInput.value = String(result.invested);
    $('depot-cash-value').value = result.cashValue === null ? '' : String(result.cashValue);
    setText('depot-value-status', result.total === null ? 'Bitte zuerst das Planbudget eintragen.'
      : result.overBudget > 0 ? 'Budget um ' + EUR2.format(result.overBudget) + ' überschritten.'
      : 'Cash-Anteil: ' + NUM2.format(result.total > 0 ? result.cashValue / result.total * 100 : 0) + ' %.');
    $('portfolio-rows').querySelectorAll('input[data-field="currentPct"]').forEach(input => {
      const id = input.closest('tr')?.dataset.rowId;
      const computed = result.positions.find(p => p.id === id);
      input.value = computed && computed.currentPct !== '' ? String(Number(computed.currentPct.toFixed(2))) : '';
      input.readOnly = true;
    });
    const planned = activeDepot().plannedBudget;
    setText('portfolio-total', result.total === null ? '—' : EUR.format(result.total));
    setText('portfolio-count', String(result.positions.length));
    setText('donut-total', result.currentValid ? '100 %' : '—');
    setText('portfolio-top', result.top ? result.top.name : '—');
    setText('portfolio-top-weight', result.top ? NUM2.format(result.top.currentPct) + ' % Ist' : 'Ist-Gewichte ergänzen');
    setText('portfolio-top3', result.currentValid ? NUM2.format(result.top3) + ' %' : '—');
    setText('portfolio-concentration', result.currentValid ? (result.hhi >= 2500 ? 'Hohe Konzentration' : result.hhi >= 1500 ? 'Mittlere Konzentration' : 'Breit verteilt') : 'Noch keine vollständigen Ist-Gewichte');
    const invested = result.currentValid ? [...result.positions].filter(p => p.currentPct > 0).sort((a,b) => b.currentPct - a.currentPct) : [];
    if (invested.length) {
      let cursor = 0;
      const slices = invested.map((row, i) => {
        const start = cursor; cursor += row.currentPct;
        return `${COLORS[i % COLORS.length]} ${start.toFixed(3)}% ${cursor.toFixed(3)}%`;
      });
      $('portfolio-donut').style.background = `conic-gradient(${slices.join(',')})`;
      $('portfolio-legend').innerHTML = invested.map((row, i) => `<div class="legend-item"><i style="background:${COLORS[i % COLORS.length]}"></i><span>${escapeHtml(row.name)}</span><b>${NUM2.format(row.currentPct)} %</b></div>`).join('');
    } else {
      $('portfolio-donut').style.background = 'conic-gradient(#2c3850 0 100%)';
      $('portfolio-legend').textContent = 'Planbudget und Kaufbeträge prüfen, um die Verteilung anzuzeigen.';
    }
    const status = $('target-status');
    status.className = 'target-status' + (result.currentValid && result.targetValid ? ' success' : ' warning');
    status.textContent = 'Ist: ' + NUM2.format(result.currentSum) + ' % · Ziel: ' + NUM2.format(result.targetSum) + ' %. ' +
      (result.currentValid && result.targetValid ? 'Cash ergänzt die verbleibenden Anteile.' : 'Planbudget und Zielgewichte prüfen. Die Zielgewichte dürfen zusammen höchstens 100 % ergeben.');
    $('target-rows').innerHTML = result.positions.length ? result.positions.map(row => {
      const current = row.currentPct === '' ? null : row.currentPct;
      const target = row.targetPct === '' ? null : row.targetPct;
      const delta = current === null || target === null ? null : target - current;
      const gap = result.currentValid && result.targetValid && result.totalComplete ? result.total * delta / 100 : null;
      const plannedAmount = planned !== '' && target !== null ? planned * target / 100 : null;
      return `<tr><td>${escapeHtml(row.name || 'Unbenannt')}</td><td>${current === null ? '—' : NUM2.format(current) + ' %'}</td>
        <td>${target === null ? '—' : NUM2.format(target) + ' %'}</td><td>${delta === null ? '—' : signed(delta) + ' pp'}</td>
        <td>${plannedAmount === null ? '—' : EUR2.format(plannedAmount)}</td><td>${gap === null ? '—' : signed(gap, n => EUR2.format(n))}</td></tr>`;
    }).join('') : '<tr><td colspan="6" class="empty-table">Noch keine Positionen vorhanden.</td></tr>';
  }

  const currencyFormatters = {};
  function money(value, currency) {
    const code = ['EUR', 'USD', 'GBP', 'CHF'].includes(currency) ? currency : 'EUR';
    if (!currencyFormatters[code]) currencyFormatters[code] = new Intl.NumberFormat('de-DE', { style: 'currency', currency: code, minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return currencyFormatters[code].format(value);
  }
  function renderTrades() {
    const query = ($('trade-search')?.value || '').trim().toLocaleLowerCase();
    const matching = strategyTrades.filter(t => !query || (String(t.asset) + ' ' + String(t.symbol || '')).toLocaleLowerCase().includes(query));
    const result = Core.analyzeTrades(matching);
    setText('journal-count', String(result.total));
    setText('journal-closed', String(result.closed));
    setText('journal-outcomes', result.winners + ' / ' + result.losers + ' / ' + (result.closed - result.winners - result.losers));
    setText('journal-winrate', result.winRate === null ? '—' : `${NUM2.format(result.winRate)} %`);
    setText('journal-average', result.averageReturn === null ? '—' : `${signed(result.averageReturn, n => `${NUM2.format(n)} %`)}`);
    const pnlNode = $('journal-pnl');
    if (pnlNode) pnlNode.textContent = result.currencies.length ? result.currencies.map(item => money(item.pnl, item.currency)).join(' / ') : '—';
    const realized = {};
    result.rows.forEach(t => { if (t.metrics.pnl !== null) realized[t.metrics.currency] = (realized[t.metrics.currency] || 0) + t.metrics.pnl; });
    setText('journal-realized', Object.keys(realized).length ? Object.entries(realized).map(([c, n]) => money(n, c)).join(' / ') : '—');

    const strategyBody = $('strategy-performance-rows');
    if (strategyBody) {
      strategyBody.innerHTML = result.strategies.length ? result.strategies.map(item => `<tr><td><strong>${escapeHtml(item.strategy)}</strong><span class="trade-detail">${item.currency}</span></td><td>${item.trades}</td><td>${NUM2.format(item.winRate)} %</td><td class="${item.averageReturn >= 0 ? 'trade-positive' : 'trade-negative'}">${signed(item.averageReturn, n => `${NUM2.format(n)} %`)}</td><td>${item.profitFactor === null ? (item.grossProfit > 0 ? '∞' : '—') : NUM2.format(item.profitFactor)}</td><td class="${item.pnl >= 0 ? 'trade-positive' : 'trade-negative'}">${money(item.pnl, item.currency)}</td></tr>`).join('') : '<tr><td colspan="6" class="empty-table">Noch keine geschlossenen Trades.</td></tr>'; 
    }
    const assetBody = $('trade-asset-rows');
    if (assetBody) {
      const assets = result.assetStats;
      setText('trade-asset-best', assets.length ? assets[0].name + ' · ' + NUM2.format(assets[0].winRate) + ' % (' + assets[0].wins + '/' + assets[0].trades + ')' : '—');
      const worst = assets.length ? [...assets].sort((a,b) => a.winRate - b.winRate || b.trades - a.trades)[0] : null;
      setText('trade-asset-worst', worst ? worst.name + ' · ' + NUM2.format(worst.winRate) + ' % (' + worst.wins + '/' + worst.trades + ')' : '—');
      assetBody.innerHTML = assets.length ? assets.map(a => '<tr><td>' + escapeHtml(a.name) + '</td><td>' + a.trades + '</td><td>' + a.wins + '</td><td>' + a.losses + '</td><td>' + a.flat + '</td><td>' + NUM2.format(a.winRate) + ' %</td><td>' + money(a.pnl, a.currency) + '</td></tr>').join('') : '<tr><td colspan="7">Noch keine geschlossenen Trades.</td></tr>';
    }
    const body = $('trade-rows');
    if (!body) return;
    if (!result.rows.length) { body.innerHTML = '<tr><td colspan="9" class="empty-table">Noch keine Trades erfasst.</td></tr>'; }
    else {
      const sorted = [...result.rows].sort((a, b) => String(b.buyDate).localeCompare(String(a.buyDate)));
      body.innerHTML = sorted.map(row => {
        const m = row.metrics;
        const status = m.closed ? 'Geschlossen' : m.sold > 0 ? 'Teilverkauft · Rest ' + NUM2.format(m.remaining) : 'Offen';
        const pnl = m.pnl !== null ? money(m.pnl, m.currency) : '—';
        const ret = m.returnPct !== null ? `${signed(m.returnPct, n => `${NUM2.format(n)} %`)}` : '—';
        if (Array.isArray(row.transactions)) {
          return `<tr><td><div class="trade-name-line"><strong>${escapeHtml(row.asset)}</strong><span class="instrument-badge ${row.instrument === 'certificate' ? 'certificate' : 'stock'}">${row.instrument === 'certificate' ? 'Zertifikat' : 'Aktie'}</span></div>
          <span class="trade-detail">${escapeHtml(row.symbol || '')}</span><button type="button" class="bookings-open" data-bookings="${escapeHtml(row.id)}">Buchungen · ${row.transactions.length}</button>
          ${row.notes ? '<span class="trade-detail">' + escapeHtml(row.notes) + '</span>' : ''}</td><td>${escapeHtml(row.strategy || '—')}</td><td>${escapeHtml(row.buyDate)}</td><td>${m.closed ? escapeHtml(row.sellDate) : '—'}</td><td>${NUM2.format(m.remaining || 0)} offen</td><td>${pnl}</td><td>${ret}</td><td>${status}</td>
          <td><div class="trade-actions"><button class="edit-trade" data-edit-trade="${escapeHtml(row.id)}" type="button" aria-label="Eintrag bearbeiten">↗</button><button class="remove-row" data-delete-trade="${escapeHtml(row.id)}" type="button" aria-label="Eintrag löschen">×</button></div></td></tr>`;
        }
        return `<tr data-trade-id="${escapeHtml(row.id)}"><td><strong>${escapeHtml(row.asset)}</strong><span class="trade-detail">${escapeHtml(row.symbol || '—')} · ${row.direction === 'short' ? 'Short' : 'Long'}${row.leverage ? ' · ' + NUM2.format(row.leverage) + '×' : ''}${row.lastLeverage ? ' → ' + NUM2.format(row.lastLeverage) + '×' : ''}</span>${row.notes ? `<span class="trade-detail">${escapeHtml(row.notes)}</span>` : ''}</td><td>${escapeHtml(row.strategy)}</td><td>${escapeHtml(row.buyDate)}<span class="trade-detail">${money(row.buyPrice, m.currency)}</span></td><td>${m.closed ? `${escapeHtml(row.sellDate)}<span class="trade-detail">${row.sellPrice !== '' ? money(Number(row.sellPrice), m.currency) : 'Manuell'}</span>` : '—'}</td><td>${NUM2.format(row.quantity)}</td><td class="${m.pnl !== null && m.pnl < 0 ? 'trade-negative' : 'trade-positive'}">${pnl}</td><td>${ret}</td><td class="${m.closed ? 'trade-closed' : 'trade-open'}">${status}${m.closed && m.holdingDays !== null ? `<span class="trade-detail">${m.holdingDays} Tage</span>` : ''}</td><td><div class="trade-actions"><button class="edit-trade" type="button" data-edit-trade="${escapeHtml(row.id)}" aria-label="Trade bearbeiten">↗</button><button class="remove-row" type="button" data-delete-trade="${escapeHtml(row.id)}" aria-label="Trade löschen">×</button></div></td></tr>`;
      }).join('');
    }
    const select = $('trade-strategy');
    if (select) {
      const selected = select.value;
      const names = availableStrategies();
      select.innerHTML = '<option value="">Strategie auswählen</option>' + names.map(name => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`).join('');
      select.value = names.find(name => strategyKey(name) === strategyKey(selected)) || '';
    }
  }
  function renderWiki() {
    const list = $('wiki-list');
    if (!list) return;
    const active = strategyWiki.filter(s => !s.archived);
    setText('wiki-count', `${active.length} STRATEGIEN`);
    if (!active.length) { list.innerHTML = '<div class="empty-state">Noch keine Strategien dokumentiert.</div>'; return; }
    list.innerHTML = active.map(item => `<article class="wiki-card" data-wiki-id="${escapeHtml(item.id)}"><div class="wiki-card-head"><div><h4>${escapeHtml(item.name)}</h4><small>${escapeHtml(item.market || 'Markt nicht festgelegt')}</small></div><div class="trade-actions"><button class="edit-trade" type="button" data-edit-wiki="${escapeHtml(item.id)}" aria-label="Strategie bearbeiten" title="Strategie bearbeiten">↗</button><button class="remove-row" type="button" data-delete-wiki="${escapeHtml(item.id)}" aria-label="Strategie löschen" title="Strategie löschen">×</button></div></div>${item.entry ? `<strong>Einstiegsregel</strong><p>${escapeHtml(item.entry)}</p>` : ''}${item.exit ? `<strong>Ausstiegsregel</strong><p>${escapeHtml(item.exit)}</p>` : ''}${item.risk ? `<strong>Risikoregel</strong><p>${escapeHtml(item.risk)}</p>` : ''}${item.notes ? `<strong>Beobachtungen</strong><p>${escapeHtml(item.notes)}</p>` : ''}</article>`).join('');
  }
  function activatePortfolioTab(tab) {
    const active = ['planner', 'journal', 'wiki'].includes(tab) ? tab : 'planner';
    ['planner', 'journal', 'wiki'].forEach(key => {
      const panel = $(`portfolio-${key}`), button = $(`tab-${key}`);
      if (panel) panel.classList.toggle('hidden', key !== active);
      if (button) { button.classList.toggle('active', key === active); button.setAttribute('aria-selected', key === active ? 'true' : 'false'); }
    });
  }
  function bindPortfolioTabs() {
    ['planner', 'journal', 'wiki'].forEach(key => $(`tab-${key}`)?.addEventListener('click', () => activatePortfolioTab(key)));
  }
  function bindJournal() {
    function renderStrategyManager() {
      const names = availableStrategies();
      $('strategy-manage-list').innerHTML = names.length ? names.map(name => `<div class="strategy-manage-row"><strong>${escapeHtml(name)}</strong><button type="button" class="button button-quiet" data-remove-strategy="${escapeHtml(name)}">Löschen</button></div>`).join('')
        : '<p class="form-status">Keine Strategien zur Auswahl vorhanden.</p>';
    }
    $('strategy-manage').addEventListener('click', () => { renderStrategyManager(); $('strategy-manage-dialog').showModal(); });
    $('strategy-manage-close').addEventListener('click', () => $('strategy-manage-dialog').close());
    $('strategy-manage-list').addEventListener('click', event => {
      const button = event.target.closest('[data-remove-strategy]');
      if (!button) return;
      const name = button.dataset.removeStrategy;
      if (!window.confirm('Strategie „' + name + '“ löschen? Bestehende Trades bleiben erhalten.')) return;
      archiveStrategy(name); saveTrades(); renderWiki(); renderTrades(); renderStrategyManager();
    });
    $('strategy-create').addEventListener('click', () => {
      $('strategy-create-form').reset();
      setText('strategy-create-status', '');
      $('strategy-create-dialog').showModal();
    });
    $('strategy-create-cancel').addEventListener('click', () => $('strategy-create-dialog').close());
    $('strategy-create-form').addEventListener('submit', event => {
      event.preventDefault();
      const name = $('strategy-create-name').value.trim();
      if (!name) { setText('strategy-create-status', 'Bitte einen Namen eingeben.'); return; }
      const existing = availableStrategies()
        .find(s => s && s.trim().toLocaleLowerCase() === name.toLocaleLowerCase());
      if (!existing) {
        strategyWiki = strategyWiki.filter(s => !s.archived || strategyKey(s.name) !== strategyKey(name));
        strategyWiki.push(normalizeWikiEntry({ id:'wiki-' + Date.now(), name, entry:$('strategy-create-entry').value.trim() }));
        saveTrades(); renderWiki(); renderTrades();
      }
      $('trade-strategy').value = existing || name;
      $('strategy-create-dialog').close();
    });
    let draft = [];
    const today = () => todayISO();
    function draw() {
      $('trade-transactions').innerHTML = draft.map((t, i) => `<div class="form-grid booking-entry ${t.type === 'sell' ? 'sell' : 'buy'}" data-entry="${i}">
        <div class="booking-entry-title">Buchung ${i + 1}</div>
        <label class="field"><span>Buchung</span><select data-part="type"><option value="buy" ${t.type === 'buy' ? 'selected' : ''}>Kauf</option><option value="sell" ${t.type === 'sell' ? 'selected' : ''}>Verkauf</option></select></label>
        <label class="field"><span>Datum</span><input data-part="date" type="date" required value="${escapeHtml(t.date)}"></label>
        <label class="field"><span>Menge</span><input data-part="quantity" type="number" min="0.000000001" step="any" required value="${escapeHtml(t.quantity)}"></label>
        <label class="field"><span>Preis je Stück</span><input data-part="price" type="number" min="0" step="any" required value="${escapeHtml(t.price)}"></label>
        <button type="button" class="button button-quiet" data-remove-entry="${i}">Buchung entfernen</button></div>`).join('');
    }
    function read() {
      $('trade-transactions').querySelectorAll('[data-entry]').forEach((row, i) => {
        for (const field of row.querySelectorAll('[data-part]')) draft[i][field.dataset.part] = field.value;
      });
    }
    function add(type) { read(); draft.push({ type, date:today(), quantity:'', price:'' }); draw(); }
    function reset() {
      editingTradeId = null; $('trade-form').reset();
      draft = [{ type:'buy', date:today(), quantity:'', price:'' }]; draw();
      $('trade-cancel').classList.add('hidden'); setText('trade-submit', 'Trade speichern');
      setText('trade-form-status', '');
    }
    draft = [{ type:'buy', date:today(), quantity:'', price:'' }]; draw();
    $('trade-add-buy').addEventListener('click', () => add('buy'));
    $('trade-add-sell').addEventListener('click', () => add('sell'));
    $('trade-transactions').addEventListener('change', event => {
      if (event.target.dataset.part !== 'type') return;
      const card = event.target.closest('[data-entry]');
      if (card) { card.classList.toggle('buy', event.target.value === 'buy'); card.classList.toggle('sell', event.target.value === 'sell'); }
    });
    $('trade-transactions').addEventListener('click', event => {
      const button = event.target.closest('[data-remove-entry]');
      if (!button) return;
      read(); draft.splice(Number(button.dataset.removeEntry), 1); draw();
    });
    $('trade-search').addEventListener('input', renderTrades);
    $('bookings-close').addEventListener('click', () => $('trade-bookings-dialog').close());
    $('trade-form').addEventListener('submit', event => {
      event.preventDefault(); read();
      if (!$('trade-asset').value.trim() || !draft.length || !draft.some(t => t.type === 'buy') || draft.some(t => t.price === '' || t.quantity === '')) {
        setText('trade-form-status', 'Bitte Wertpapier und mindestens einen vollständigen Kauf eintragen.'); return;
      }
      const result = Core.calculateTransactions(draft);
      if (result.error) { setText('trade-form-status', result.error); return; }
      const sorted = result.entries;
      const buys = sorted.filter(t => t.type === 'buy'), sells = sorted.filter(t => t.type === 'sell');
      const record = normalizeTrade({ id:editingTradeId || 'trade-' + Date.now(), asset:$('trade-asset').value.trim(),
        symbol:$('trade-symbol').value.trim(), strategy:$('trade-strategy').value.trim() || 'Ohne Strategie',
        currency:$('trade-currency').value, instrument:$('trade-instrument').value, transactions:draft,
        buyDate:buys[0].date, buyPrice:buys[0].price, quantity:result.bought,
        sellDate:result.remaining < 1e-9 && sells.length ? sells[sells.length-1].date : '',
        sellPrice:sells.length ? sells[sells.length-1].price : '', notes:$('trade-notes').value.trim() });
      const i = strategyTrades.findIndex(t => t.id === editingTradeId);
      if (i >= 0) strategyTrades[i] = record; else strategyTrades.push(record);
      saveTrades(); renderTrades(); reset(); setText('trade-form-status', 'Gespeichert.');
    });
    $('trade-cancel').addEventListener('click', reset);
    $('trade-rows').addEventListener('click', event => {
      const bookings = event.target.closest('[data-bookings]');
      if (bookings) {
        const t = strategyTrades.find(r => r.id === bookings.dataset.bookings);
        if (!t || !Array.isArray(t.transactions)) return;
        setText('bookings-title', 'Buchungen · ' + t.asset);
        $('bookings-list').innerHTML = t.transactions.map(entry => `<article class="booking-card ${entry.type === 'sell' ? 'sell' : 'buy'}">
          <strong>${entry.type === 'sell' ? 'Verkauf' : 'Kauf'}</strong><span>${escapeHtml(entry.date)}</span>
          <span>${escapeHtml(String(entry.quantity))} Stück</span><b>${money(entry.price, t.currency)} je Stück</b></article>`).join('');
        $('trade-bookings-dialog').showModal(); return;
      }
      const edit = event.target.closest('button[data-edit-trade]');
      if (edit) {
        const t = strategyTrades.find(r => r.id === edit.dataset.editTrade);
        if (!t) return;
        if (!Array.isArray(t.transactions) && (t.mode === 'manual' || t.fees > 0 || (t.direction === 'short' && t.instrument !== 'certificate'))) {
          setText('trade-form-status', 'Dieser ältere Eintrag mit manueller Berechnung, Gebühren oder Short bleibt unverändert. Er kann als neuer Eintrag erfasst werden.');
          return;
        }
        if (!Array.isArray(t.transactions) && !window.confirm('Diesen älteren Eintrag beim nächsten Speichern in einzelne Buchungen umwandeln?')) return;
        editingTradeId = t.id;
        draft = Array.isArray(t.transactions) ? t.transactions.map(x => ({ ...x })) : [
          { type:'buy', date:t.buyDate, quantity:t.quantity, price:t.buyPrice },
          ...(t.sellDate && t.sellPrice !== '' ? [{ type:'sell', date:t.sellDate, quantity:t.quantity, price:t.sellPrice }] : [])
        ];
        draw();
        $('trade-asset').value = t.asset; $('trade-symbol').value = t.symbol; $('trade-strategy').value = t.strategy;
        $('trade-currency').value = t.currency; $('trade-instrument').value = t.instrument === 'certificate' ? 'certificate' : 'stock'; $('trade-notes').value = t.notes;
        $('trade-cancel').classList.remove('hidden'); setText('trade-submit', 'Änderungen speichern');
        $('trade-form').scrollIntoView?.({ behavior:'smooth' }); return;
      }
      const del = event.target.closest('button[data-delete-trade]');
      if (!del) return;
      const t = strategyTrades.find(r => r.id === del.dataset.deleteTrade);
      if (!t || !window.confirm('Trade wirklich löschen?')) return;
      strategyTrades = strategyTrades.filter(r => r.id !== t.id); if (editingTradeId === t.id) reset();
      saveTrades(); renderTrades();
    });
    function resetWikiForm() {
      editingWikiId = null; $('wiki-form').reset(); setText('wiki-submit', '＋ Strategie speichern'); $('wiki-cancel')?.classList.add('hidden');
      setText('wiki-status', 'Die Strategie wird in deinem persönlichen Wiki gespeichert.');
    }
    $('wiki-form')?.addEventListener('submit', event => {
      event.preventDefault();
      const name = $('wiki-name').value.trim();
      if (!name) { setText('wiki-status', 'Bitte gib einen Strategienamen ein.'); return; }
      const id = editingWikiId || `wiki-${Date.now()}-${strategyWiki.length}`;
      const item = normalizeWikiEntry({ id, name, market: $('wiki-market').value.trim(), entry: $('wiki-entry').value.trim(), exit: $('wiki-exit').value.trim(), risk: $('wiki-risk').value.trim(), notes: $('wiki-notes').value.trim() });
      strategyWiki = strategyWiki.filter(s => !s.archived || strategyKey(s.name) !== strategyKey(name));
      if (editingWikiId) { const index = strategyWiki.findIndex(row => row.id === editingWikiId); if (index >= 0) strategyWiki[index] = item; }
      else strategyWiki.push(item);
      const wasEditing = Boolean(editingWikiId);
      saveTrades(); renderWiki(); renderTrades(); resetWikiForm(); setText('wiki-status', wasEditing ? 'Strategie wurde aktualisiert.' : 'Strategie wurde in deinem persönlichen Wiki gespeichert.');
    });
    $('wiki-cancel')?.addEventListener('click', resetWikiForm);
    $('wiki-list')?.addEventListener('click', event => {
      const editButton = event.target.closest('button[data-edit-wiki]');
      if (editButton) {
        const item = strategyWiki.find(row => row.id === editButton.dataset.editWiki); if (!item) return;
        editingWikiId = item.id; $('wiki-name').value = item.name; $('wiki-market').value = item.market; $('wiki-entry').value = item.entry; $('wiki-exit').value = item.exit; $('wiki-risk').value = item.risk; $('wiki-notes').value = item.notes;
        setText('wiki-submit', 'Änderungen speichern'); $('wiki-cancel')?.classList.remove('hidden'); setText('wiki-status', 'Du bearbeitest eine bestehende Strategie.'); $('wiki-form').scrollIntoView?.({ behavior: 'smooth', block: 'start' }); return;
      }
      const button = event.target.closest('button[data-delete-wiki]');
      if (!button) return;
      const item = strategyWiki.find(row => row.id === button.dataset.deleteWiki);
      if (!item || !window.confirm(`Strategie „${item.name}“ wirklich löschen? Trades bleiben erhalten.`)) return;
      archiveStrategy(item.name); saveTrades(); renderWiki(); renderTrades();
      if (editingWikiId === button.dataset.deleteWiki) resetWikiForm();
    });
    $('export-workspace')?.addEventListener('click', () => {
      const payload = { format: 'market-pulse-workspace', version: 2, exportedAt: new Date().toISOString(), depots: serializeDepots(), activeDepotId, strategyTrades, strategyWiki };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = `market-pulse-backup-${todayISO()}.json`; link.click(); URL.revokeObjectURL(url);
      setText('trade-form-status', 'JSON-Backup wurde erstellt. Bewahre die Datei sicher auf.');
    });
    $('import-workspace')?.addEventListener('change', async event => {
      const file = event.target.files?.[0]; if (!file) return;
      try {
        const payload = JSON.parse(await file.text());
        if (payload?.format !== 'market-pulse-workspace' || ![1, 2].includes(Number(payload.version))) throw new Error('Das ist kein unterstütztes Market-Pulse-Backup.');
        if (!window.confirm('Das Backup ersetzt die aktuell lokal gespeicherten Wunschdepot-, Trade- und Wiki-Daten. Fortfahren?')) return;
        replaceDepots(payload.depots || payload.portfolio, payload.activeDepotId || '');
        strategyTrades = Array.isArray(payload.strategyTrades) ? payload.strategyTrades.map(normalizeTrade) : [];
        strategyWiki = Array.isArray(payload.strategyWiki) ? payload.strategyWiki.map(normalizeWikiEntry) : [];
        saveWorkspaceLocal(); renderWorkspace(); queueCloudSave(); setText('trade-form-status', 'Backup erfolgreich importiert.');
      } catch (error) { setText('trade-form-status', error.message || 'Backup konnte nicht gelesen werden.'); }
      event.target.value = '';
    });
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

  function renderFx() { window.MarketPulseFx?.render(); }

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

  const SECTION_IDS = ['portfolio', 'wealth', 'fx', 'macro', 'intermarket', 'cheatsheets', 'knowledge', 'insider', 'quartalsvergleich'];

  function activateView(viewId, updateHistory = true) {
    const activeId = SECTION_IDS.includes(viewId) ? viewId : 'home';
    const home = $('home-view');
    if (home) home.classList.toggle('hidden', activeId !== 'home');

    SECTION_IDS.forEach((id) => {
      const section = $(id);
      if (section) {
        section.classList.toggle('hidden', id !== activeId);
        section.setAttribute('aria-hidden', id !== activeId ? 'true' : 'false');
      }
    });

    document.querySelectorAll('.top-nav a, .feature-card').forEach((link) => {
      const target = String(link.getAttribute('href') || '').slice(1);
      const selected = target === activeId;
      link.classList.toggle('active', selected);
      if (link.classList.contains('top-nav-link')) {
        if (selected) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
      }
    });

    const hash = activeId === 'home' ? '#top' : `#${activeId}`;
    if (updateHistory && window.location && window.location.hash !== hash && window.history?.pushState) {
      window.history.pushState({ view: activeId }, '', hash);
    }
  }

  function syncViewFromHash() {
    const requested = String(window.location?.hash || '').replace(/^#/, '');
    activateView(requested || 'home', false);
  }

  function bindNavigation() {
    document.querySelectorAll('.top-nav a, .feature-card').forEach((link) => {
      link.addEventListener('click', (event) => {
        const target = String(link.getAttribute('href') || '').replace(/^#/, '');
        if (!SECTION_IDS.includes(target)) return;
        event.preventDefault();
        activateView(target);
        window.scrollTo?.({ top: 0, behavior: 'smooth' });
      });
    });

    const brand = document.querySelector('.brand');
    if (brand) {
      brand.addEventListener('click', (event) => {
        event.preventDefault();
        activateView('home');
        window.scrollTo?.({ top: 0, behavior: 'smooth' });
      });
    }
    window.addEventListener?.('popstate', syncViewFromHash);
    syncViewFromHash();
  }

  function bindAccountUi() {
    const dialog = $('account-dialog');
    $('account-open')?.addEventListener('click', () => { if (dialog?.showModal) dialog.showModal(); else if (dialog) dialog.setAttribute('open', ''); });
    $('account-close')?.addEventListener('click', () => dialog?.close?.());
    const api = window.MarketPulseAuth;
    function updateAccount(user) {
      cloudUser = user || null;
      const configured = Boolean(api?.configured);
      $('auth-unconfigured')?.classList.toggle('hidden', configured);
      $('auth-configured')?.classList.toggle('hidden', !configured || Boolean(user));
      $('auth-signed-in')?.classList.toggle('hidden', !user);
      if (user) {
        setText('auth-user-email', user.email || 'Angemeldet');
        setText('account-open', 'Mein Konto'); setStorageLabel('KONTO VERBUNDEN', true);
      } else {
        setText('account-open', 'Anmelden'); setStorageLabel('LOKALE SPEICHERUNG', false);
      }
    }
    if (!api?.configured) setText('auth-status', 'Sobald dein Supabase-Projekt angelegt ist, aktivieren wir hier Registrierung, Anmeldung und Cloud-Synchronisierung.');
    $('auth-login')?.addEventListener('click', async () => {
      if (!api?.configured) { setText('auth-status', 'Supabase ist noch nicht konfiguriert.'); return; }
      setText('auth-status', 'Anmeldung läuft …');
      const { error } = await api.signIn($('auth-email').value.trim(), $('auth-password').value);
      setText('auth-status', error ? error.message : 'Erfolgreich angemeldet. Dein Workspace wird geladen.');
    });
    $('auth-signup')?.addEventListener('click', async () => {
      if (!api?.configured) { setText('auth-status', 'Supabase ist noch nicht konfiguriert.'); return; }
      const email = $('auth-email').value.trim(), password = $('auth-password').value;
      if (password.length < 8) { setText('auth-status', 'Bitte verwende ein Passwort mit mindestens 8 Zeichen.'); return; }
      setText('auth-status', 'Konto wird erstellt …');
      const { data, error } = await api.signUp(email, password);
      setText('auth-status', error ? error.message : (data?.session ? 'Konto erstellt und angemeldet.' : 'Konto erstellt. Bitte bestätige zuerst den Link in deiner E-Mail und melde dich danach an.'));
    });
    $('auth-update-password')?.addEventListener('click', async () => {
      const password = $('auth-new-password').value;
      if (password.length < 8) { setText('auth-status', 'Bitte verwende ein Passwort mit mindestens 8 Zeichen.'); return; }
      const { error } = await api.updatePassword(password);
      setText('auth-status', error ? error.message : 'Dein Passwort wurde geändert.');
      if (!error) { $('auth-recovery')?.classList.add('hidden'); $('auth-signed-in')?.classList.remove('hidden'); }
    });
    $('auth-reset')?.addEventListener('click', async () => {
      if (!api?.configured) { setText('auth-status', 'Supabase ist noch nicht konfiguriert.'); return; }
      const email = $('auth-email').value.trim();
      if (!email) { setText('auth-status', 'Bitte trage zuerst deine E-Mail-Adresse ein.'); return; }
      const { error } = await api.resetPassword(email);
      setText('auth-status', error ? error.message : 'Falls für diese Adresse ein Konto besteht, wurde ein Link zum Zurücksetzen versendet.');
    });
    $('auth-logout')?.addEventListener('click', async () => {
      const { error } = await api.signOut(); setText('auth-status', error ? error.message : 'Du wurdest abgemeldet.');
    });
    if (api?.subscribe) api.subscribe(async (user, eventName) => {
      const previousUser = cloudUser;
      updateAccount(user);
      if (eventName === 'PASSWORD_RECOVERY') {
        $('auth-configured')?.classList.add('hidden'); $('auth-signed-in')?.classList.add('hidden'); $('auth-recovery')?.classList.remove('hidden');
        setText('auth-status', 'Bitte gib dein neues Passwort ein.');
      } else if (eventName !== 'INITIAL_SESSION' || !user) {
        $('auth-recovery')?.classList.add('hidden');
      }
      if (user && (eventName === 'SIGNED_IN' || eventName === 'INITIAL_SESSION')) await loadCloudWorkspace(user);
      else if (!user && previousUser) {
        replaceDepots([]); strategyTrades = []; strategyWiki = [];
        try { localStorage.removeItem(STORAGE_KEY); localStorage.removeItem(ACTIVE_DEPOT_KEY); localStorage.removeItem(TRADES_KEY); localStorage.removeItem(WIKI_KEY); } catch { /* local storage may be disabled */ }
        renderWorkspace(); setStorageLabel('LOKALE SPEICHERUNG', false);
        setText('trade-save-status', 'Du bist abgemeldet. Der lokale Cache wurde aus diesem Browser entfernt.');
      }
    });
    else updateAccount(null);
  }

  function bindEvents() {
    $('depot-select').addEventListener('change', event => selectDepot(event.target.value));
    $('depot-rename').addEventListener('click', () => {
      const name = $('depot-name').value.trim().slice(0, 80);
      if (!name) { setText('depot-status', 'Bitte gib einen Namen ein.'); return; }
      activeDepot().name = name;
      savePortfolio(); renderDepotSelector(); setText('depot-status', 'Depotname gespeichert.');
    });
    $('depot-create').addEventListener('click', () => {
      serializeDepots();
      const id = 'depot-' + Date.now() + '-' + Math.random().toString(36).slice(2, 9);
      let n = 1;
      while (depots.some(depot => depot.name === 'Wunschdepot ' + n)) n++;
      depots.push({ type: 'market-pulse-depot-v1', weightModel: 2, id, name: 'Wunschdepot ' + n, plannedBudget: '', currentTotal: '', positions: [] });
      activeDepotId = id; positionRows = activeDepot().positions;
      savePortfolio(); renderWorkspace(); setText('depot-status', 'Neues Wunschdepot angelegt.');
    });
    $('depot-delete').addEventListener('click', () => {
      if (depots.length <= 1 || !window.confirm('Wunschdepot „' + activeDepot().name + '“ samt Positionen löschen?')) return;
      depots = depots.filter(depot => depot.id !== activeDepotId);
      activeDepotId = depots[0].id; positionRows = activeDepot().positions;
      savePortfolio(); renderWorkspace(); setText('depot-status', 'Depot gelöscht.');
    });
    $('depot-planned-budget').addEventListener('input', event => {
      const value = event.target.value;
      activeDepot().plannedBudget = value === '' ? '' : Math.max(0, Math.min(1e9, Number(value) || 0));
      savePortfolio(); renderPortfolio();
    });
    $('add-position').addEventListener('click', () => {
      positionRows.push(newPosition());
      savePortfolio(); renderPortfolioRows(); renderPortfolio();
      const inputs = $('portfolio-rows').querySelectorAll('input[data-field="name"]');
      if (inputs.length) inputs[inputs.length - 1].focus();
    });
    $('clear-portfolio').addEventListener('click', () => {
      if (!positionRows.length) return;
      if (!window.confirm('Alle lokal gespeicherten Wunschdepot-Bausteine löschen?')) return;
      positionRows = [];
      activeDepot().cashValue = '';
      activeDepot().cashTargetPct = '';
      activeDepot().currentTotal = '';
      savePortfolio();
      renderDepotSelector(); renderPortfolioRows(); renderPortfolio();
      setText('portfolio-save-status', 'Dein lokaler Wunschdepot-Plan wurde zurückgesetzt.');
    });
    $('portfolio-rows').addEventListener('input', (event) => {
      const input = event.target.closest('input[data-field]');
      if (!input) return;
      const row = positionRows.find((item) => item.id === input.closest('tr')?.dataset.rowId);
      if (!row) return;
      const field = input.dataset.field;
      if (field === 'name') row.name = input.value;
      if (field === 'actualValue') {
        row.actualValue = input.value === '' ? '' : Math.max(0, Math.min(1e9, Number(input.value) || 0));
        row.plannedValue = 0;
        activeDepot().currentTotal = '';
      }
      if (field === 'currentPct') row.currentPct = input.value === '' ? '' : Math.max(0, Math.min(100, Number(input.value) || 0));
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
  }

  function init() {
    renderDepotSelector();
    saveWorkspaceLocal();
    renderPortfolioRows();
    renderPortfolio();
    renderCompound();
    renderFx();
    renderMacro();
    renderKnowledge();
    renderTrades();
    renderWiki();
    bindNavigation();
    bindPortfolioTabs();
    bindJournal();
    bindAccountUi();
    bindEvents();
  }

  init();
})();

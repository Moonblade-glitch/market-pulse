/* Pure calculation helpers. No network access, storage, or DOM dependency. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.MarketPulseCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function finiteNumber(value, fallback = 0) {
    const number = Number(value);
    return Number.isFinite(number) ? number : fallback;
  }


  const CSV_MAX_BYTES = 50 * 1024 * 1024;
  const CSV_MAX_DATA_ROWS = 100000;

  function prepareCsvDocument(content, { maxBytes = CSV_MAX_BYTES, maxDataRows = CSV_MAX_DATA_ROWS } = {}) {
    if (typeof content !== 'string') throw new TypeError('Die CSV-Datei konnte nicht als Text gelesen werden.');
    const text = content.replace(/^\uFEFF/, '');
    const byteLength = typeof TextEncoder !== 'undefined'
      ? new TextEncoder().encode(text).byteLength
      : text.length * 2;
    if (byteLength > maxBytes) throw new RangeError(`Die CSV-Datei ist größer als ${Math.round(maxBytes / (1024 * 1024))} MB.`);
    if (text.includes('\u0000')) throw new Error('Die Datei scheint nicht als UTF-8-Text gespeichert zu sein. Bitte als CSV UTF-8 exportieren.');
    if (!text.trim()) throw new Error('Die CSV-Datei ist leer.');

    const candidates = [';', ',', '\t'];
    function countDelimiters(line, delimiter) {
      let count = 0;
      let quoted = false;
      for (let i = 0; i < line.length; i += 1) {
        if (line[i] === '"') {
          if (quoted && line[i + 1] === '"') i += 1;
          else quoted = !quoted;
        } else if (!quoted && line[i] === delimiter) count += 1;
      }
      return count;
    }
    const firstLine = text.split(/\r?\n/, 1)[0];
    const delimiter = candidates.map(value => ({ value, count: countDelimiters(firstLine, value) }))
      .sort((a, b) => b.count - a.count)[0];
    if (!delimiter || delimiter.count < 1) throw new Error('Kein CSV-Spaltentrenner gefunden. Erwartet werden Semikolon, Komma oder Tabulator.');

    return {
      text,
      delimiter: delimiter.value,
      maxDataRows,
      rows: [],
      row: [],
      field: '',
      quoted: false
    };
  }

  function consumeCsvRange(state, start, end) {
    const { text, delimiter, maxDataRows } = state;
    let { row, field, quoted } = state;
    for (let i = start; i < end; i += 1) {
      const char = text[i];
      if (quoted) {
        if (char === '"' && text[i + 1] === '"') { field += '"'; i += 1; }
        else if (char === '"') quoted = false;
        else field += char;
      } else if (char === '"' && field.length === 0) {
        quoted = true;
      } else if (char === delimiter) {
        row.push(field.trim()); field = '';
      } else if (char === '\n' || char === '\r') {
        if (char === '\r' && text[i + 1] === '\n') i += 1;
        row.push(field.trim()); field = '';
        if (row.some(cell => cell !== '')) state.rows.push(row);
        row = [];
        if (state.rows.length > maxDataRows + 1) throw new RangeError(`Die CSV-Datei enthält mehr als ${maxDataRows.toLocaleString('de-DE')} Datenzeilen.`);
      } else {
        field += char;
      }
    }
    state.row = row;
    state.field = field;
    state.quoted = quoted;
  }

  function finalizeCsvDocument(state) {
    if (state.quoted) throw new Error('Die CSV-Datei enthält ein nicht geschlossenes Anführungszeichen.');
    state.row.push(state.field.trim());
    if (state.row.some(cell => cell !== '')) state.rows.push(state.row);
    if (state.rows.length < 2) throw new Error('Die CSV-Datei benötigt eine Kopfzeile und mindestens eine Datenzeile.');
    const headers = state.rows.shift().map((header, index) => header || `Spalte ${index + 1}`);
    if (headers.length < 2) throw new Error('Die CSV-Datei enthält weniger als zwei Spalten.');
    const dataRows = state.rows;
    if (dataRows.length > state.maxDataRows) throw new RangeError(`Die CSV-Datei enthält mehr als ${state.maxDataRows.toLocaleString('de-DE')} Datenzeilen.`);
    const normalizedRows = dataRows.map(values => headers.map((_, index) => values[index] ?? ''));
    return { delimiter: state.delimiter, headers, rows: normalizedRows };
  }

  function parseCsvDocument(content, options = {}) {
    const state = prepareCsvDocument(content, options);
    consumeCsvRange(state, 0, state.text.length);
    return finalizeCsvDocument(state);
  }

  async function parseCsvDocumentAsync(content, options = {}, onProgress = () => {}) {
    const state = prepareCsvDocument(content, options);
    const textLength = state.text.length;
    const chunkSize = Math.max(32768, Math.min(262144, Number(options.chunkSize) || 196608));
    onProgress(0);
    for (let start = 0; start < textLength;) {
      let end = Math.min(textLength, start + chunkSize);
      // Keep CRLF and escaped/closing quote pairs together when they straddle a chunk boundary.
      if (end < textLength && (state.text[end - 1] === '\r' || state.text[end - 1] === '\"')) end += 1;
      consumeCsvRange(state, start, end);
      onProgress(Math.min(99, Math.round(end / textLength * 100)));
      start = end;
      // Yield to the browser between chunks so the progress indicator and page remain responsive.
      await new Promise(resolve => setTimeout(resolve, 0));
    }
    const parsed = finalizeCsvDocument(state);
    onProgress(100);
    return parsed;
  }

  function parseLocalizedNumber(value) {
    let text = String(value ?? '').trim();
    if (!text) return null;
    const negativeByParentheses = /^\(.*\)$/.test(text);
    text = text.replace(/[()\s\u00a0\u202f'’]/g, '').replace(/[^0-9,\.\-+]/g, '');
    if (!text || !/[0-9]/.test(text)) return null;
    const sign = negativeByParentheses || text.startsWith('-') ? -1 : 1;
    text = text.replace(/[+\-]/g, '');
    const comma = text.lastIndexOf(',');
    const dot = text.lastIndexOf('.');
    let decimalSeparator = null;
    if (comma >= 0 && dot >= 0) {
      const last = Math.max(comma, dot);
      const trailing = text.length - last - 1;
      if (trailing >= 1 && trailing <= 2) decimalSeparator = text[last];
    } else if (comma >= 0 || dot >= 0) {
      const sep = comma >= 0 ? ',' : '.';
      const pieces = text.split(sep);
      const trailing = pieces[pieces.length - 1].length;
      if (pieces.length === 2 && trailing >= 1 && trailing <= 2) decimalSeparator = sep;
      else if (pieces.length > 2 && trailing >= 1 && trailing <= 2) decimalSeparator = sep;
    }
    if (decimalSeparator) {
      const lastIndex = text.lastIndexOf(decimalSeparator);
      const integerPart = text.slice(0, lastIndex).replace(/[,.]/g, '');
      const decimalPart = text.slice(lastIndex + 1).replace(/[,.]/g, '');
      text = `${integerPart}.${decimalPart}`;
    } else {
      text = text.replace(/[,.]/g, '');
    }
    const number = Number(text);
    return Number.isFinite(number) ? sign * number : null;
  }

  function calculatePortfolio(rows) {
    const clean = (Array.isArray(rows) ? rows : []).map((row, index) => {
      const name = String(row?.name ?? '').trim();
      const currentValue = Math.max(0, finiteNumber(row?.currentValue));
      const basisRaw = row?.costBasis === '' || row?.costBasis === null || row?.costBasis === undefined
        ? null : finiteNumber(row.costBasis, null);
      const costBasis = basisRaw === null ? null : Math.max(0, basisRaw);
      const targetRaw = row?.targetPct === '' || row?.targetPct === null || row?.targetPct === undefined
        ? null : finiteNumber(row.targetPct, null);
      const targetPct = targetRaw === null ? null : Math.max(0, targetRaw);
      return { id: row?.id ?? String(index), name, currentValue, costBasis, targetPct };
    }).filter(row => row.name || row.currentValue > 0 || row.costBasis !== null || row.targetPct !== null)
      .map(row => ({ ...row, name: row.name || 'Unbenannt' }));

    const total = clean.reduce((sum, row) => sum + row.currentValue, 0);
    const costBasisCount = clean.filter(row => row.costBasis !== null).length;
    const costBasisComplete = clean.length > 0 && costBasisCount === clean.length;
    const totalCostBasis = costBasisComplete ? clean.reduce((sum, row) => sum + row.costBasis, 0) : null;
    const breakEvenValid = costBasisComplete && totalCostBasis > 0;

    const positions = clean.map(row => {
      const currentPct = total > 0 ? row.currentValue / total * 100 : 0;
      const breakEvenPct = breakEvenValid ? row.costBasis / totalCostBasis * 100 : null;
      const target = row.targetPct;
      return {
        ...row,
        currentPct,
        breakEvenPct,
        currentDeviationPct: target === null ? null : target - currentPct,
        breakEvenDeviationPct: target === null || breakEvenPct === null ? null : target - breakEvenPct,
        currentRebalanceValue: target === null || total <= 0 ? null : total * target / 100 - row.currentValue,
        breakEvenRebalanceValue: target === null || !breakEvenValid ? null : totalCostBasis * target / 100 - row.costBasis
      };
    });
    const sorted = [...positions].sort((a, b) => b.currentValue - a.currentValue);
    const top = sorted.find(row => row.currentValue > 0) || null;
    const top3Pct = total > 0 ? sorted.slice(0, 3).reduce((sum, row) => sum + row.currentPct, 0) : 0;
    const hhi = total > 0 ? positions.reduce((sum, row) => sum + Math.pow(row.currentPct, 2), 0) : 0;
    const hasTargets = positions.some(row => row.targetPct !== null);
    const targetsComplete = positions.length > 0 && positions.every(row => row.targetPct !== null);
    const targetSum = positions.reduce((sum, row) => sum + (row.targetPct ?? 0), 0);
    const targetsValid = total > 0 && targetsComplete && Math.abs(targetSum - 100) < 0.051;
    const unrealizedPnl = costBasisComplete ? total - totalCostBasis : null;
    const unrealizedPnlPct = costBasisComplete && totalCostBasis > 0 ? unrealizedPnl / totalCostBasis * 100 : null;

    return {
      positions, total, count: positions.length, top, top3Pct, hhi,
      targetSum, hasTargets, targetsComplete, targetsValid,
      costBasisCount, costBasisComplete, totalCostBasis, breakEvenValid,
      unrealizedPnl, unrealizedPnlPct
    };
  }

  function simulateCompound({ startCapital = 0, monthlyContribution = 0, annualReturnPct = 0, years = 1 }) {
    const start = Math.max(0, finiteNumber(startCapital));
    const monthly = Math.max(0, finiteNumber(monthlyContribution));
    const yearsInt = Math.max(1, Math.min(60, Math.round(finiteNumber(years, 1))));
    const annualRate = Math.max(-0.95, Math.min(1, finiteNumber(annualReturnPct) / 100));
    const monthlyRate = Math.pow(1 + annualRate, 1 / 12) - 1;
    const totalMonths = yearsInt * 12;
    let balance = start;
    const points = [{ month: 0, year: 0, value: balance }];
    for (let month = 1; month <= totalMonths; month += 1) {
      balance = balance * (1 + monthlyRate) + monthly;
      if (month % 12 === 0 || month === totalMonths) {
        points.push({ month, year: month / 12, value: balance });
      }
    }
    const invested = start + monthly * totalMonths;
    return { finalValue: balance, invested, gain: balance - invested, years: yearsInt, monthlyRate, points };
  }

  function convertEurUsd({ eurAmount = 0, buyRate = 1, sellRate = 1, feePct = 0 }) {
    const eur = Math.max(0, finiteNumber(eurAmount));
    const buy = finiteNumber(buyRate);
    const sell = finiteNumber(sellRate);
    const fee = Math.max(0, Math.min(10, finiteNumber(feePct))) / 100;
    if (buy <= 0 || sell <= 0) throw new RangeError('Wechselkurse müssen größer als 0 sein.');
    const usdReceived = eur * buy * (1 - fee);
    const eurReturned = usdReceived / sell * (1 - fee);
    const profit = eurReturned - eur;
    return {
      eurStart: eur,
      usdReceived,
      eurReturned,
      profit,
      profitPct: eur > 0 ? profit / eur * 100 : 0,
      rateMovePct: (sell / buy - 1) * 100,
      usdStrengthPct: (buy / sell - 1) * 100,
      feePct: fee * 100
    };
  }

  function macroBias({ rates = 'stable', inflation = 'stable', growth = 'stable' }) {
    const r = rates === 'fall' ? -1 : rates === 'rise' ? 1 : 0;
    const i = inflation === 'rise' ? 1 : inflation === 'fall' ? -1 : 0;
    const g = growth === 'strong' ? 1 : growth === 'weak' ? -1 : 0;
    const scores = {
      'Aktien': 0.9 * -r - 0.35 * i + 1.15 * g,
      'Staatsanleihen': -1.25 * r - 0.75 * i - 0.35 * g,
      'US-Dollar': 0.65 * r + 0.3 * g + (growth === 'weak' ? 0.25 : 0),
      'Gold': -0.75 * r + 0.65 * i - 0.25 * g,
      'Silber': -0.45 * r + 0.55 * i + 0.8 * g,
      'Öl / Rohstoffe': 0.1 * r + 0.75 * i + 1.0 * g
    };
    const notes = {
      'Aktien': 'Zinsen beeinflussen Diskontierung und Finanzierungskosten; Wachstum wirkt auf Umsätze und Gewinne.',
      'Staatsanleihen': 'Sinkende Renditen stützen bestehende Anleihen; hohe Inflation kann Renditen nach oben drücken.',
      'US-Dollar': 'Relative Zinsen und Wachstum beeinflussen Kapitalströme. In Stressphasen kann zusätzlich ein Sicherheitsaufschlag wirken.',
      'Gold': 'Niedrigere Realzins-Erwartungen und Inflationssorgen können Gold stützen; ein starker Dollar kann bremsen.',
      'Silber': 'Silber verbindet Edelmetall- und Industrienachfrage und reagiert deshalb auf beide Seiten.',
      'Öl / Rohstoffe': 'Konjunktur beeinflusst Nachfrage; Inflation und Angebotsengpässe können Rohstoffe zusätzlich treiben.'
    };
    return Object.entries(scores).map(([asset, score]) => ({
      asset,
      score,
      direction: score > 0.55 ? 'up' : score < -0.55 ? 'down' : 'flat',
      label: score > 0.55 ? 'Rückenwind' : score < -0.55 ? 'Gegenwind' : 'Gemischt / neutral',
      notes: notes[asset]
    }));
  }


  const NORMALIZED_BROKER_HEADERS = [
    'record_type', 'date', 'snapshot_date', 'isin', 'symbol', 'name', 'transaction_type',
    'quantity', 'price_per_unit', 'gross_amount', 'fees', 'taxes', 'cash_flow', 'currency',
    'fx_rate_to_eur', 'realized_pnl', 'current_price', 'market_value', 'cost_basis_total', 'notes'
  ];

  function parseNormalizedDecimal(value) {
    const text = String(value ?? '').trim();
    if (!text) return null;
    // The normalized format requires a dot decimal separator and no thousands separators.
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(text)) return null;
    const number = Number(text);
    return Number.isFinite(number) ? number : null;
  }

  function normalizeIsoDate(value) {
    const text = String(value ?? '').trim();
    if (!text) return '';
    if (!/^\d{4}-\d{2}-\d{2}(?:$|T)/.test(text)) return '';
    const stamp = Date.parse(text.length === 10 ? `${text}T00:00:00Z` : text);
    return Number.isFinite(stamp) ? new Date(stamp).toISOString() : '';
  }

  function analyzeNormalizedBrokerData(parsed, currentYear = new Date().getFullYear()) {
    if (!parsed || !Array.isArray(parsed.headers) || !Array.isArray(parsed.rows)) {
      throw new TypeError('Die normalisierte CSV konnte nicht gelesen werden.');
    }
    const headers = parsed.headers.map(value => String(value ?? '').trim().toLowerCase());
    const missingHeaders = NORMALIZED_BROKER_HEADERS.filter(header => !headers.includes(header));
    if (missingHeaders.length) {
      throw new Error(`Das Importformat ist nicht vollständig. Fehlende Spalten: ${missingHeaders.join(', ')}. Bitte die Datei mit dem Market-Pulse-Prompt neu erstellen.`);
    }
    const index = Object.fromEntries(NORMALIZED_BROKER_HEADERS.map(header => [header, headers.indexOf(header)]));
    const valueOf = (cells, key) => String(cells[index[key]] ?? '').trim();
    const numberOf = (cells, key) => parseNormalizedDecimal(valueOf(cells, key));
    const currencyToEur = (amount, currency, rate) => {
      if (amount === null || !Number.isFinite(amount)) return null;
      const code = String(currency || '').trim().toUpperCase();
      if (code === 'EUR') return amount;
      if (!code) return null;
      return rate !== null && rate > 0 ? amount * rate : null;
    };
    const groups = new Map();
    const globalTransactions = [];
    const warnings = [];
    let transactionCount = 0;
    let otherTransactionTypes = 0;
    let positionRecordCount = 0;
    let unmappedRows = 0;
    let unknownTypes = 0;
    let periodStart = '';
    let periodEnd = '';
    const yearTotals = { realizedPnlEur: 0, dividendsEur: 0, interestEur: 0, feesEur: 0 };
    const yearQuality = { realizedPnlMissing: 0, unconvertedRows: 0 };
    let yearKnownRows = 0;

    const normalizedRecords = parsed.rows.map((cells, rowIndex) => {
      const recordType = valueOf(cells, 'record_type').toUpperCase();
      const date = normalizeIsoDate(valueOf(cells, 'date'));
      const snapshotDate = normalizeIsoDate(valueOf(cells, 'snapshot_date'));
      const isin = valueOf(cells, 'isin').toUpperCase();
      const symbol = valueOf(cells, 'symbol').toUpperCase();
      const name = valueOf(cells, 'name').slice(0, 160);
      const transactionType = valueOf(cells, 'transaction_type').toUpperCase();
      const key = isin || symbol || (name ? `NAME:${name.toLocaleLowerCase('de-DE')}` : '');
      const currency = valueOf(cells, 'currency').toUpperCase();
      const record = {
        rowNumber: rowIndex + 2, recordType, date, snapshotDate, isin, symbol, name, key, transactionType, currency,
        quantity: numberOf(cells, 'quantity'), pricePerUnit: numberOf(cells, 'price_per_unit'),
        grossAmount: numberOf(cells, 'gross_amount'), fees: numberOf(cells, 'fees'), taxes: numberOf(cells, 'taxes'),
        cashFlow: numberOf(cells, 'cash_flow'), fxRate: numberOf(cells, 'fx_rate_to_eur'),
        realizedPnl: numberOf(cells, 'realized_pnl'), currentPrice: numberOf(cells, 'current_price'),
        marketValue: numberOf(cells, 'market_value'), costBasisTotal: numberOf(cells, 'cost_basis_total'),
        notes: valueOf(cells, 'notes').slice(0, 500)
      };
      const d = record.recordType === 'POSITION' ? (record.snapshotDate || record.date) : record.date;
      if (d) {
        if (!periodStart || d < periodStart) periodStart = d;
        if (!periodEnd || d > periodEnd) periodEnd = d;
      }
      if (!['TRANSACTION', 'POSITION'].includes(record.recordType)) {
        unknownTypes += 1;
        return record;
      }
      if (record.recordType === 'TRANSACTION') transactionCount += 1;
      if (!key) {
        if (record.recordType === 'TRANSACTION' && ['DIVIDEND', 'INTEREST', 'FEE', 'TAX', 'OTHER'].includes(record.transactionType)) {
          globalTransactions.push(record);
        } else {
          unmappedRows += 1;
        }
        return record;
      }
      if (!groups.has(key)) {
        groups.set(key, {
          key, isin, symbol, name: name || symbol || isin, currency,
          transactions: [], snapshot: null
        });
      }
      const group = groups.get(key);
      if (name) group.name = name;
      if (currency) group.currency = currency;
      if (record.recordType === 'POSITION') {
        positionRecordCount += 1;
        const stamp = record.snapshotDate || record.date || '';
        const oldStamp = group.snapshot ? (group.snapshot.snapshotDate || group.snapshot.date || '') : '';
        if (!group.snapshot || stamp >= oldStamp) group.snapshot = record;
      } else {
        group.transactions.push(record);
      }
      return record;
    });

    let realizedPnlCount = 0;
    let marketValueCount = 0;
    let costBasisCount = 0;
    let openPositionCount = 0;
    let unknownQuantityGroups = 0;
    let portfolioValueEur = 0;
    let portfolioCostBasisEur = 0;
    let unrealizedPnlEur = 0;
    let unrealizedCount = 0;
    const assets = [];

    for (const group of groups.values()) {
      const txs = group.transactions.sort((a, b) => (a.date || '').localeCompare(b.date || '') || a.rowNumber - b.rowNumber);
      const lots = [];
      let derivedQuantity = 0;
      let quantityKnown = txs.length > 0;
      let buyCount = 0;
      let sellCount = 0;
      let assetRealizedPnlYtd = 0;
      let assetRealizedPnlMissing = 0;
      let buyVolumeEur = 0;
      let sellVolumeEur = 0;

      for (const tx of txs) {
        const type = tx.transactionType;
        const q = tx.quantity;
        const year = tx.date ? Number(tx.date.slice(0, 4)) : null;
        const feesRaw = tx.fees === null ? 0 : Math.abs(tx.fees);
        const baseRaw = tx.grossAmount !== null ? Math.abs(tx.grossAmount)
          : (q !== null && tx.pricePerUnit !== null ? q * Math.abs(tx.pricePerUnit) : null);
        const grossEur = currencyToEur(baseRaw, tx.currency, tx.fxRate);
        const feesEur = currencyToEur(feesRaw, tx.currency, tx.fxRate);

        if (type === 'BUY') {
          buyCount += 1;
          if (q === null || q <= 0) quantityKnown = false;
          else derivedQuantity += q;
          if (grossEur !== null) buyVolumeEur += grossEur;
          const lotCost = grossEur !== null && feesEur !== null ? grossEur + feesEur : null;
          if (q !== null && q > 0) lots.push({ quantity: q, costEur: lotCost });
        } else if (type === 'SELL') {
          sellCount += 1;
          if (q === null || q <= 0) quantityKnown = false;
          else derivedQuantity -= q;
          if (grossEur !== null) sellVolumeEur += grossEur;
          let matchedQty = 0;
          let matchedCost = 0;
          let matchedCostKnown = true;
          let remaining = q !== null && q > 0 ? q : 0;
          while (remaining > 1e-10 && lots.length) {
            const lot = lots[0];
            const take = Math.min(remaining, lot.quantity);
            matchedQty += take;
            if (lot.costEur === null) matchedCostKnown = false;
            else matchedCost += lot.costEur * (take / lot.quantity);
            lot.quantity -= take;
            if (lot.costEur !== null) lot.costEur *= (1 - take / (lot.quantity + take));
            remaining -= take;
            if (lot.quantity <= 1e-10) lots.shift();
          }
          const explicitPnlEur = tx.realizedPnl === null ? null : currencyToEur(tx.realizedPnl, tx.currency, tx.fxRate);
          let calculatedPnl = explicitPnlEur;
          if (calculatedPnl === null && q !== null && q > 0 && matchedQty >= q - 1e-8 && matchedCostKnown && grossEur !== null && feesEur !== null) {
            calculatedPnl = grossEur - feesEur - matchedCost;
          }
          if (year === currentYear) {
            if (calculatedPnl !== null) {
              assetRealizedPnlYtd += calculatedPnl;
              yearTotals.realizedPnlEur += calculatedPnl;
              realizedPnlCount += 1;
              yearKnownRows += 1;
            } else {
              assetRealizedPnlMissing += 1;
              yearQuality.realizedPnlMissing += 1;
            }
          }
        } else if (type === 'TRANSFER_IN') {
          if (q === null || q <= 0) quantityKnown = false;
          else {
            derivedQuantity += q;
            const transferBasisRaw = tx.costBasisTotal !== null ? Math.abs(tx.costBasisTotal) : baseRaw;
            const transferBasisEur = currencyToEur(transferBasisRaw, tx.currency, tx.fxRate);
            const transferFeesEur = feesEur ?? 0;
            lots.push({ quantity: q, costEur: transferBasisEur === null ? null : transferBasisEur + transferFeesEur });
          }
        } else if (type === 'TRANSFER_OUT') {
          if (q === null || q <= 0) quantityKnown = false;
          else {
            derivedQuantity -= q;
            let remaining = q;
            while (remaining > 1e-10 && lots.length) {
              const lot = lots[0];
              const take = Math.min(remaining, lot.quantity);
              if (lot.costEur !== null) lot.costEur *= (1 - take / lot.quantity);
              lot.quantity -= take;
              remaining -= take;
              if (lot.quantity <= 1e-10) lots.shift();
            }
          }
        } else if (type === 'DIVIDEND' || type === 'INTEREST') {
          const rawIncome = tx.cashFlow !== null ? tx.cashFlow : baseRaw;
          const amountEur = currencyToEur(rawIncome, tx.currency, tx.fxRate);
          if (year === currentYear && amountEur !== null) {
            if (type === 'DIVIDEND') yearTotals.dividendsEur += amountEur;
            else yearTotals.interestEur += amountEur;
            yearKnownRows += 1;
          } else if (year === currentYear && rawIncome !== null) yearQuality.unconvertedRows += 1;
        } else if (type === 'FEE') {
          const feeRaw = tx.cashFlow !== null ? Math.abs(tx.cashFlow) : (tx.fees !== null ? Math.abs(tx.fees) : baseRaw);
          const feeEur = currencyToEur(feeRaw, tx.currency, tx.fxRate);
          if (year === currentYear && feeEur !== null) { yearTotals.feesEur += feeEur; yearKnownRows += 1; }
          else if (year === currentYear && feeRaw !== null) yearQuality.unconvertedRows += 1;
        } else if (type === 'OTHER' || !['BUY', 'SELL', 'TRANSFER_IN', 'TRANSFER_OUT', 'DIVIDEND', 'INTEREST', 'FEE', 'TAX'].includes(type)) {
          otherTransactionTypes += 1;
        }
      }

      const snapshot = group.snapshot;
      let quantity = snapshot && snapshot.quantity !== null ? snapshot.quantity : (quantityKnown ? derivedQuantity : null);
      if (snapshot && quantity === null && snapshot.marketValue !== null && snapshot.currentPrice !== null && snapshot.currentPrice > 0) {
        quantity = snapshot.marketValue / snapshot.currentPrice;
      }
      const latestCurrency = snapshot?.currency || group.currency || '';
      const latestRate = snapshot?.fxRate ?? null;
      let currentPrice = snapshot?.currentPrice ?? null;
      const marketValueNative = snapshot?.marketValue !== null && snapshot?.marketValue !== undefined
        ? Math.abs(snapshot.marketValue)
        : (quantity !== null && currentPrice !== null ? quantity * currentPrice : null);
      if (currentPrice === null && quantity !== null && quantity > 0 && marketValueNative !== null) {
        currentPrice = marketValueNative / quantity;
      }
      const marketValueEur = currencyToEur(marketValueNative, latestCurrency, latestRate);
      let remainingCostEur = lots.reduce((sum, lot) => sum + (lot.costEur === null ? 0 : lot.costEur), 0);
      const remainingCostKnown = lots.every(lot => lot.costEur !== null);
      const snapshotCostEur = snapshot?.costBasisTotal === null || snapshot?.costBasisTotal === undefined
        ? null : currencyToEur(Math.abs(snapshot.costBasisTotal), latestCurrency, latestRate);
      const costBasisEur = snapshotCostEur !== null ? snapshotCostEur : (remainingCostKnown && lots.length ? remainingCostEur : (quantity === 0 ? 0 : null));
      const open = quantity !== null && quantity > 1e-10;
      if (!open) { if (txs.length && quantity === null) unknownQuantityGroups += 1; continue; }
      openPositionCount += 1;
      if (marketValueEur !== null) { portfolioValueEur += marketValueEur; marketValueCount += 1; }
      if (costBasisEur !== null) { portfolioCostBasisEur += costBasisEur; costBasisCount += 1; }
      const unrealized = marketValueEur !== null && costBasisEur !== null ? marketValueEur - costBasisEur : null;
      if (unrealized !== null) { unrealizedPnlEur += unrealized; unrealizedCount += 1; }
      assets.push({
        key: group.key, isin: group.isin, symbol: group.symbol, name: group.name || group.symbol || group.isin,
        currency: latestCurrency, quantity, currentPrice, marketValue: marketValueNative,
        marketValueEur, weightPct: null, costBasisEur, averageCostEur: costBasisEur !== null && quantity > 0 ? costBasisEur / quantity : null,
        unrealizedPnlEur: unrealized, unrealizedPnlPct: unrealized !== null && costBasisEur > 0 ? (unrealized / costBasisEur) * 100 : null,
        costWeightPct: null, buyCount, sellCount, realizedPnlYtdEur: assetRealizedPnlYtd,
        realizedPnlMissing: assetRealizedPnlMissing, hasSnapshot: Boolean(snapshot),
        lastSnapshotDate: snapshot ? (snapshot.snapshotDate || snapshot.date || '') : '',
        notes: snapshot?.notes || ''
      });
    }

    for (const tx of globalTransactions) {
      const year = tx.date ? Number(tx.date.slice(0, 4)) : null;
      if (tx.transactionType === 'OTHER') { otherTransactionTypes += 1; continue; }
      if (tx.transactionType === 'TAX' || year !== currentYear) continue;
      if (tx.transactionType === 'DIVIDEND' || tx.transactionType === 'INTEREST') {
        const rawIncome = tx.cashFlow !== null ? tx.cashFlow : tx.grossAmount;
        const amountEur = currencyToEur(rawIncome, tx.currency, tx.fxRate);
        if (amountEur !== null) {
          if (tx.transactionType === 'DIVIDEND') yearTotals.dividendsEur += amountEur;
          else yearTotals.interestEur += amountEur;
          yearKnownRows += 1;
        } else if (rawIncome !== null) yearQuality.unconvertedRows += 1;
      } else if (tx.transactionType === 'FEE') {
        const feeRaw = tx.cashFlow !== null ? Math.abs(tx.cashFlow) : (tx.fees !== null ? Math.abs(tx.fees) : tx.grossAmount === null ? null : Math.abs(tx.grossAmount));
        const feeEur = currencyToEur(feeRaw, tx.currency, tx.fxRate);
        if (feeEur !== null) { yearTotals.feesEur += feeEur; yearKnownRows += 1; }
        else if (feeRaw !== null) yearQuality.unconvertedRows += 1;
      }
    }

    assets.sort((a, b) => (b.marketValueEur ?? -1) - (a.marketValueEur ?? -1));
    const completeCostBasis = openPositionCount > 0 && costBasisCount === openPositionCount;
    for (const asset of assets) {
      asset.weightPct = portfolioValueEur > 0 && asset.marketValueEur !== null
        ? asset.marketValueEur / portfolioValueEur * 100 : null;
      asset.costWeightPct = completeCostBasis && portfolioCostBasisEur > 0 && asset.costBasisEur !== null
        ? asset.costBasisEur / portfolioCostBasisEur * 100 : null;
    }
    if (unmappedRows) warnings.push(`${unmappedRows} Datensätze ohne ISIN, Symbol und Wertpapiername wurden nicht zugeordnet.`);
    if (unknownQuantityGroups) warnings.push(`Für ${unknownQuantityGroups} Wertpapiergruppe(n) fehlen Stückzahlen oder ein aktueller Positions-Snapshot. Daraus wird kein Bestand geschätzt.`);
    if (unknownTypes) warnings.push(`${unknownTypes} Datensätze mit unbekanntem record_type wurden ignoriert.`);
    if (otherTransactionTypes) warnings.push(`${otherTransactionTypes} als OTHER gekennzeichnete Buchungen wurden nicht in das Jahresergebnis eingerechnet.`);
    if (marketValueCount < openPositionCount) warnings.push(`Für ${openPositionCount - marketValueCount} offene Position(en) fehlt ein aktueller Marktwert oder bei Fremdwährungen der EUR-Wechselkurs. Die Depotgewichtung bezieht sich nur auf bewertbare Positionen.`);
    if (yearQuality.realizedPnlMissing) warnings.push(`${yearQuality.realizedPnlMissing} Verkäufe im laufenden Jahr hatten weder einen Broker-Gewinn/Verlust noch ausreichende FIFO-Daten.`);
    if (yearQuality.unconvertedRows) warnings.push(`${yearQuality.unconvertedRows} Erträge/Gebühren konnten mangels Wechselkurs nicht in EUR umgerechnet werden.`);
    const ytdResult = yearTotals.realizedPnlEur + yearTotals.dividendsEur + yearTotals.interestEur - yearTotals.feesEur;
    const hasYearData = yearKnownRows > 0;
    const yearResultPartial = yearQuality.realizedPnlMissing > 0 || yearQuality.unconvertedRows > 0;
    return {
      kind: 'normalized-marketpulse-v2',
      formatVersion: 'marketpulse_import_v2',
      importedRows: parsed.rows.length,
      transactionCount,
      positionRecordCount,
      assetCount: openPositionCount,
      portfolioValueEur: marketValueCount ? portfolioValueEur : null,
      marketValueCount,
      openPositionCount,
      unknownQuantityGroups,
      portfolioCostBasisEur: costBasisCount ? portfolioCostBasisEur : null,
      costBasisCount,
      unrealizedPnlEur: unrealizedCount ? unrealizedPnlEur : null,
      unrealizedCount,
      year: currentYear,
      realizedPnlYtdEur: yearTotals.realizedPnlEur,
      dividendsYtdEur: yearTotals.dividendsEur,
      interestYtdEur: yearTotals.interestEur,
      feesYtdEur: yearTotals.feesEur,
      yearResultEur: hasYearData ? ytdResult : null,
      yearResultPartial,
      realizedPnlCount,
      missingYearPnlCount: yearQuality.realizedPnlMissing,
      warnings,
      periodStart,
      periodEnd,
      assets
    };
  }

  return { calculatePortfolio, simulateCompound, convertEurUsd, macroBias, parseCsvDocument, parseCsvDocumentAsync, parseLocalizedNumber, analyzeNormalizedBrokerData, NORMALIZED_BROKER_HEADERS, CSV_MAX_BYTES, CSV_MAX_DATA_ROWS };
});

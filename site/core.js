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

  return { calculatePortfolio, simulateCompound, convertEurUsd, macroBias, parseCsvDocument, parseCsvDocumentAsync, parseLocalizedNumber, CSV_MAX_BYTES, CSV_MAX_DATA_ROWS };
});

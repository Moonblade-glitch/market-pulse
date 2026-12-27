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

  // Fixed, editable example allocation. No market data is fetched or calculated offline.
  const sampleCompanies = [
    ['Apple (AAPL)', 18.49], ['Nvidia (NVDA)', 12.77], ['Microsoft (MSFT)', 12.65],
    ['Alphabet (GOOGL)', 12.90], ['Meta (META)', 6.86], ['Netflix (NFLX)', 0.95],
    ['Amazon (AMZN)', 10.77], ['Home Depot (HD)', 1.25], ['McDonald’s (MCD)', 0.75],
    ['Berkshire Hathaway (BRK.B)', 4.61], ['JPMorgan Chase (JPM)', 3.04], ['Visa (V)', 3.01],
    ['Eli Lilly (LLY)', 4.41], ['Johnson & Johnson (JNJ)', 2.30], ['AbbVie (ABBV)', 1.90],
    ['General Electric (GE)', 1.32], ['RTX (RTX)', 1.03], ['Caterpillar (CAT)', 0.99]
  ];

  function allocateUnits(weights, units) {
    const total = weights.reduce((sum, n) => sum + n, 0);
    const exact = weights.map(n => n / total * units);
    const rounded = exact.map(Math.floor);
    const order = exact.map((n, i) => ({ i, remainder: n - rounded[i] }))
      .sort((a, b) => b.remainder - a.remainder);
    let remaining = units - rounded.reduce((sum, n) => sum + n, 0);
    for (let i = 0; i < remaining; i++) rounded[order[i].i] += 1;
    return rounded;
  }

  function buildSamplePortfolio(budget) {
    const amount = Math.max(0, Math.min(1e9, finiteNumber(budget)));
    const basisPoints = sampleCompanies.map(row => Math.round(row[1] * 100));
    const cents = allocateUnits(basisPoints, Math.round(amount * 100));
    return sampleCompanies.map(([name, weight], i) => ({
      name, targetPct: weight, plannedValue: cents[i] / 100
    }));
  }

  function sampleDepot() {
    return { type: 'market-pulse-depot-v1', weightModel: 2, id: 'sample-cap-six-v1', name: 'Beispieldepot',
      plannedBudget: 10000, currentTotal: '',
      positions: buildSamplePortfolio(10000).map((row, i) => ({
        id: 'sample-position-' + i, name: row.name, currentPct: '', targetPct: row.targetPct, plannedValue: row.plannedValue
      })) };
  }

  function optionalNumber(value, max = 1e9) {
    return value === '' || value == null ? '' : Math.max(0, Math.min(max, finiteNumber(value)));
  }

  function normalizeDepotPositions(rows, oldModel = false) {
    return (Array.isArray(rows) ? rows : []).filter(row => row && typeof row === 'object').map((row, i) => ({
      id: String(row.id || 'position-' + i), name: String(row.name || ''),
      currentPct: oldModel ? '' : optionalNumber(row.currentPct, 100),
      targetPct: optionalNumber(row.targetPct, 100),
      plannedValue: Math.max(0, finiteNumber(row.plannedValue ?? (oldModel ? row.currentValue : 0)))
    }));
  }

  function normalizeDepots(value) {
    const rows = Array.isArray(value) ? value : [];
    if (rows.some(row => row?.type === 'market-pulse-depot-v1')) {
      const seen = new Set();
      const depots = rows.filter(row => row?.type === 'market-pulse-depot-v1').map((row, i) => {
        let id = String(row.id || 'depot-' + i);
        while (seen.has(id)) id += '-copy';
        seen.add(id);
        const old = row.weightModel !== 2;
        const positions = normalizeDepotPositions(row.positions, old);
        const oldBudget = positions.reduce((sum, p) => sum + p.plannedValue, 0);
        return { type: 'market-pulse-depot-v1', weightModel: 2, id,
          name: id === 'sample-cap-six-v1' && row.name === 'Sektoren nach Marktkapitalisierung' ? 'Beispieldepot' : String(row.name || 'Wunschdepot').slice(0, 80),
          plannedBudget: optionalNumber(row.plannedBudget ?? (oldBudget || '')),
          currentTotal: optionalNumber(row.currentTotal), positions };
      });
      return depots.length ? depots : [sampleDepot()];
    }
    const depots = [sampleDepot()];
    const positions = normalizeDepotPositions(rows, true);
    if (positions.length) depots.push({ type: 'market-pulse-depot-v1', weightModel: 2, id: 'legacy-depot', name: 'Bisheriges Wunschdepot',
      plannedBudget: positions.reduce((sum, p) => sum + p.plannedValue, 0) || '', currentTotal: '', positions });
    return depots;
  }

  function calculateWeights(rows, totalValue) {
    const positions = normalizeDepotPositions(rows).filter(row => row.name || row.currentPct !== '' || row.targetPct !== '');
    const currentSum = positions.reduce((sum, p) => sum + (p.currentPct === '' ? 0 : p.currentPct), 0);
    const targetSum = positions.reduce((sum, p) => sum + (p.targetPct === '' ? 0 : p.targetPct), 0);
    const currentComplete = positions.length > 0 && positions.every(p => p.currentPct !== '');
    const targetComplete = positions.length > 0 && positions.every(p => p.targetPct !== '');
    const currentValid = currentComplete && Math.abs(currentSum - 100) < 0.0051;
    const targetValid = targetComplete && Math.abs(targetSum - 100) < 0.0051;
    const total = totalValue === '' || totalValue == null ? null : Math.max(0, finiteNumber(totalValue));
    const sorted = currentValid ? [...positions].sort((a, b) => b.currentPct - a.currentPct) : [];
    return { positions, currentSum, targetSum, currentComplete, targetComplete, currentValid, targetValid, total,
      top: sorted[0] || null, top3: sorted.slice(0, 3).reduce((sum, p) => sum + p.currentPct, 0),
      hhi: sorted.reduce((sum, p) => sum + p.currentPct ** 2, 0) };
  }

  function calculatePortfolio(rows) {
    const clean = (Array.isArray(rows) ? rows : []).map((row, index) => {
      const name = String(row?.name ?? '').trim();
      const currentValue = Math.max(0, finiteNumber(row?.currentValue));
      const targetRaw = row?.targetPct === '' || row?.targetPct === null || row?.targetPct === undefined
        ? null : finiteNumber(row.targetPct, null);
      const targetPct = targetRaw === null ? null : Math.max(0, targetRaw);
      return { id: row?.id ?? String(index), name, currentValue, targetPct };
    }).filter(row => row.name || row.currentValue > 0 || row.targetPct !== null)
      .map(row => ({ ...row, name: row.name || 'Unbenannt' }));

    const total = clean.reduce((sum, row) => sum + row.currentValue, 0);
    const positions = clean.map(row => ({
      ...row,
      currentPct: total > 0 ? row.currentValue / total * 100 : 0,
      targetValue: row.targetPct === null ? null : total * row.targetPct / 100,
      deviationPct: row.targetPct === null ? null : (total > 0 ? row.targetPct - row.currentValue / total * 100 : null),
      valueGap: row.targetPct === null || total <= 0 ? null : total * row.targetPct / 100 - row.currentValue
    }));
    const sorted = [...positions].sort((a, b) => b.currentValue - a.currentValue);
    const top = sorted.find(row => row.currentValue > 0) || null;
    const top3Pct = total > 0 ? sorted.slice(0, 3).reduce((sum, row) => sum + row.currentPct, 0) : 0;
    const hhi = total > 0 ? positions.reduce((sum, row) => sum + Math.pow(row.currentPct, 2), 0) : 0;
    const active = positions.filter(row => row.name !== 'Unbenannt' || row.currentValue > 0);
    const hasTargets = active.some(row => row.targetPct !== null);
    const targetsComplete = active.length > 0 && active.every(row => row.targetPct !== null);
    const targetSum = active.reduce((sum, row) => sum + (row.targetPct ?? 0), 0);
    const targetsValid = total > 0 && targetsComplete && Math.abs(targetSum - 100) < 0.051;

    return { positions, total, count: positions.length, top, top3Pct, hhi, targetSum, hasTargets, targetsComplete, targetsValid };
  }

  function calculateTrade(trade) {
    const buyPrice = Math.max(0, finiteNumber(trade?.buyPrice));
    const quantity = Math.max(0, finiteNumber(trade?.quantity));
    const fees = Math.max(0, finiteNumber(trade?.fees));
    const sellPrice = trade?.sellPrice === '' || trade?.sellPrice === null || trade?.sellPrice === undefined
      ? null : Math.max(0, finiteNumber(trade.sellPrice));
    const sellDate = trade?.sellDate ? String(trade.sellDate) : '';
    const closed = sellPrice !== null && sellDate.length > 0;
    const invested = buyPrice * quantity + fees / 2;
    const pnl = closed ? (sellPrice - buyPrice) * quantity - fees : null;
    const returnPct = closed && invested > 0 ? pnl / invested * 100 : null;
    let holdingDays = null;
    if (closed && trade?.buyDate) {
      const start = Date.parse(`${trade.buyDate}T00:00:00Z`);
      const end = Date.parse(`${sellDate}T00:00:00Z`);
      if (Number.isFinite(start) && Number.isFinite(end) && end >= start) holdingDays = Math.round((end - start) / 86400000);
    }
    return { closed, invested, pnl, returnPct, holdingDays, currency: String(trade?.currency || 'EUR').toUpperCase() };
  }

  function analyzeTrades(trades) {
    const rows = (Array.isArray(trades) ? trades : []).map((trade) => ({ ...trade, metrics: calculateTrade(trade) }));
    const closed = rows.filter((trade) => trade.metrics.closed);
    const winners = closed.filter((trade) => trade.metrics.pnl > 0);
    const losers = closed.filter((trade) => trade.metrics.pnl < 0);
    const currencies = {};
    closed.forEach((trade) => {
      const currency = trade.metrics.currency;
      if (!currencies[currency]) currencies[currency] = { currency, pnl: 0, trades: 0, winners: 0, losers: 0 };
      const group = currencies[currency];
      group.pnl += trade.metrics.pnl;
      group.trades += 1;
      if (trade.metrics.pnl > 0) group.winners += 1;
      if (trade.metrics.pnl < 0) group.losers += 1;
    });
    const strategyMap = new Map();
    closed.forEach((trade) => {
      const name = String(trade.strategy || 'Ohne Strategie').trim() || 'Ohne Strategie';
      const key = `${name.toLocaleLowerCase()}|${trade.metrics.currency}`;
      if (!strategyMap.has(key)) strategyMap.set(key, { strategy: name, currency: trade.metrics.currency, trades: 0, winners: 0, pnl: 0, returnTotal: 0, grossProfit: 0, grossLoss: 0 });
      const group = strategyMap.get(key);
      group.trades += 1;
      group.pnl += trade.metrics.pnl;
      group.returnTotal += trade.metrics.returnPct;
      if (trade.metrics.pnl > 0) { group.winners += 1; group.grossProfit += trade.metrics.pnl; }
      if (trade.metrics.pnl < 0) group.grossLoss += Math.abs(trade.metrics.pnl);
    });
    const strategies = [...strategyMap.values()].map((group) => ({
      ...group,
      winRate: group.trades ? group.winners / group.trades * 100 : 0,
      averageReturn: group.trades ? group.returnTotal / group.trades : 0,
      profitFactor: group.grossLoss > 0 ? group.grossProfit / group.grossLoss : null
    })).sort((a, b) => a.strategy.localeCompare(b.strategy));
    return {
      total: rows.length,
      open: rows.length - closed.length,
      closed: closed.length,
      winners: winners.length,
      losers: losers.length,
      winRate: closed.length ? winners.length / closed.length * 100 : null,
      averageReturn: closed.length ? closed.reduce((sum, trade) => sum + trade.metrics.returnPct, 0) / closed.length : null,
      bestTrade: closed.length ? closed.reduce((best, trade) => trade.metrics.returnPct > best.metrics.returnPct ? trade : best) : null,
      worstTrade: closed.length ? closed.reduce((worst, trade) => trade.metrics.returnPct < worst.metrics.returnPct ? trade : worst) : null,
      currencies: Object.values(currencies),
      strategies,
      rows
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

  return { buildSamplePortfolio, sampleDepot, normalizeDepots, calculateWeights, calculatePortfolio, calculateTrade, analyzeTrades, simulateCompound, convertEurUsd, macroBias };
});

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

  function emptyDepot() {
    return { type: 'market-pulse-depot-v1', weightModel: 2, id: 'depot-default', name: 'Wunschdepot 1',
      plannedBudget: '', currentTotal: '', cashValue: '', cashTargetPct: '', positions: [] };
  }

  function optionalNumber(value, max = 1e9) {
    return value === '' || value == null ? '' : Math.max(0, Math.min(max, finiteNumber(value)));
  }

  function normalizeDepotPositions(rows, oldModel = false) {
    return (Array.isArray(rows) ? rows : []).filter(row => row && typeof row === 'object').map((row, i) => ({
      id: String(row.id || 'position-' + i), name: String(row.name || ''),
      currentPct: oldModel ? '' : optionalNumber(row.currentPct, 100),
      actualValue: oldModel ? optionalNumber(row.plannedValue ?? row.currentValue) : optionalNumber(row.actualValue),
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
        positions.forEach(p => {
          if (p.actualValue === '' && p.plannedValue > 0) p.actualValue = optionalNumber(p.plannedValue);
        });
        const oldBudget = positions.reduce((sum, p) => sum + p.plannedValue, 0);
        return { type: 'market-pulse-depot-v1', weightModel: 2, id,
          name: id === 'sample-cap-six-v1' && row.name === 'Sektoren nach Marktkapitalisierung' ? 'Beispieldepot' : String(row.name || 'Wunschdepot').slice(0, 80),
          plannedBudget: optionalNumber(row.plannedBudget ?? (oldBudget || '')),
          currentTotal: optionalNumber(row.currentTotal), cashValue: optionalNumber(row.cashValue),
          cashTargetPct: optionalNumber(row.cashTargetPct, 100), positions };
      });
      return depots.length ? depots : [emptyDepot()];
    }
    const depots = [];
    const positions = normalizeDepotPositions(rows, true);
    if (positions.length) depots.push({ type: 'market-pulse-depot-v1', weightModel: 2, id: 'legacy-depot', name: 'Bisheriges Wunschdepot',
      plannedBudget: positions.reduce((sum, p) => sum + p.plannedValue, 0) || '', currentTotal: '', cashValue: '', cashTargetPct: '', positions });
    return depots.length ? depots : [emptyDepot()];
  }

  function calculateWeights(rows, totalValue, cash = {}) {
    const positions = normalizeDepotPositions(rows).filter(row => row.name || row.currentPct !== '' || row.targetPct !== '' || row.actualValue !== '');
    const cashValue = optionalNumber(cash.cashValue);
    if (cashValue !== '' || optionalNumber(cash.cashTargetPct, 100) !== '') {
      positions.push({ id: '__cash__', name: 'Cash', actualValue: cashValue, currentPct: '', targetPct: optionalNumber(cash.cashTargetPct, 100) === '' ? 0 : optionalNumber(cash.cashTargetPct, 100), plannedValue: 0 });
    }
    const hasValues = positions.some(p => p.actualValue !== '');
    const valuesComplete = positions.length > 0 && positions.every(p => p.actualValue !== '');
    const valueSum = positions.reduce((sum, p) => sum + (p.actualValue || 0), 0);
    const computedWeights = valuesComplete && valueSum > 0;
    if (hasValues) positions.forEach(p => { p.currentPct = computedWeights ? p.actualValue / valueSum * 100 : ''; });
    const currentSum = positions.reduce((sum, p) => sum + (p.currentPct === '' ? 0 : p.currentPct), 0);
    const targetSum = positions.reduce((sum, p) => sum + (p.targetPct === '' ? 0 : p.targetPct), 0);
    const currentComplete = positions.length > 0 && positions.every(p => p.currentPct !== '');
    const targetComplete = positions.length > 0 && positions.every(p => p.targetPct !== '');
    const currentValid = currentComplete && Math.abs(currentSum - 100) < 0.0051;
    const targetValid = targetComplete && Math.abs(targetSum - 100) < 0.0051;
    const total = hasValues ? valueSum : totalValue === '' || totalValue == null ? null : Math.max(0, finiteNumber(totalValue));
    const totalComplete = hasValues ? valuesComplete : total !== null;
    const sorted = currentValid ? [...positions].sort((a, b) => b.currentPct - a.currentPct) : [];
    return { positions, currentSum, targetSum, currentComplete, targetComplete, currentValid, targetValid, total, hasValues, valuesComplete, computedWeights, totalComplete,
      top: sorted[0] || null, top3: sorted.slice(0, 3).reduce((sum, p) => sum + p.currentPct, 0),
      hhi: sorted.reduce((sum, p) => sum + p.currentPct ** 2, 0) };
  }

  function calculatePlan(rows, budgetValue) {
    const positions = normalizeDepotPositions(rows).filter(p => p.name || p.actualValue !== '' || p.targetPct !== '');
    const budget = optionalNumber(budgetValue);
    const total = budget === '' ? null : budget;
    const invested = positions.reduce((sum, p) => sum + (p.actualValue === '' ? 0 : p.actualValue), 0);
    const cashValue = total === null ? null : Math.max(0, total - invested);
    const overBudget = total === null ? 0 : Math.max(0, invested - total);
    const targetSum = positions.reduce((sum, p) => sum + (p.targetPct === '' ? 0 : p.targetPct), 0);
    const cashTarget = Math.max(0, 100 - targetSum);
    positions.forEach(p => { p.currentPct = total > 0 ? (p.actualValue || 0) / total * 100 : ''; });
    if (total !== null) positions.push({ id: '__cash__', name: 'Cash', actualValue: cashValue,
      currentPct: total > 0 ? cashValue / total * 100 : '', targetPct: cashTarget, plannedValue: 0 });
    const currentValid = total > 0 && overBudget < 0.005;
    const targetValid = positions.length > 0 && targetSum <= 100.0051 && positions.every(p => p.targetPct !== '');
    const sorted = currentValid ? [...positions].sort((a,b) => b.currentPct - a.currentPct) : [];
    return { positions, total, invested, cashValue, cashTarget, overBudget, currentValid, targetValid,
      currentSum: total > 0 ? positions.reduce((s,p) => s + p.currentPct, 0) : 0,
      targetSum: targetSum + (total !== null ? cashTarget : 0), totalComplete: total !== null && currentValid,
      top: sorted[0] || null, top3: sorted.slice(0,3).reduce((s,p) => s + p.currentPct, 0),
      hhi: sorted.reduce((s,p) => s + p.currentPct ** 2, 0) };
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

  function calculateTransactions(transactions) {
    const entries = (Array.isArray(transactions) ? transactions : []).map((t, i) => ({
      type: t.type === 'sell' ? 'sell' : 'buy', date: String(t.date || ''), price: Number(t.price), quantity: Number(t.quantity), index: i
    })).sort((a,b) => a.date.localeCompare(b.date) || a.index - b.index);
    const lots = [];
    let remaining = 0, realized = 0, soldCost = 0, sold = 0, bought = 0;
    for (const t of entries) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(t.date) || !(t.price >= 0) || !(t.quantity > 0) || !Number.isFinite(t.price * t.quantity))
        return { error: 'Bitte Datum, Preis und Menge jeder Buchung prüfen.' };
      if (t.type === 'buy') {
        if (t.price <= 0) return { error: 'Der Kaufpreis muss größer als 0 sein.' };
        lots.push({ quantity: t.quantity, price: t.price }); remaining += t.quantity; bought += t.quantity;
      } else {
        if (t.quantity > remaining + 1e-9) return { error: 'Es können nur bereits gekaufte Einheiten verkauft werden.' };
        let toSell = t.quantity;
        while (toSell > 1e-9 && lots.length) {
          const lot = lots[0], count = Math.min(toSell, lot.quantity);
          soldCost += count * lot.price; realized += count * (t.price - lot.price);
          lot.quantity -= count; toSell -= count;
          if (lot.quantity < 1e-9) lots.shift();
        }
        remaining = Math.max(0, remaining - t.quantity); sold += t.quantity;
      }
    }
    return { entries, remaining, realized, soldCost, sold, bought };
  }

  function calculateTrade(trade) {
    if (Array.isArray(trade?.transactions)) {
      const t = calculateTransactions(trade.transactions);
      if (t.error) return { closed:false, invested:0, pnl:null, returnPct:null, holdingDays:null, currency:trade.currency || 'EUR' };
      const closed = t.sold > 0 && t.remaining < 1e-9;
      const start = t.entries[0]?.date, end = t.entries[t.entries.length - 1]?.date;
      const days = closed ? Math.round((Date.parse(end) - Date.parse(start)) / 86400000) : null;
      return { closed, invested:t.soldCost, pnl:t.sold > 0 ? t.realized : null,
        returnPct:t.soldCost > 0 ? t.realized / t.soldCost * 100 : null,
        holdingDays:days, currency:trade.currency || 'EUR', remaining:t.remaining, sold:t.sold, bought:t.bought };
    }
    const buyPrice = Math.max(0, finiteNumber(trade?.buyPrice));
    const quantity = Math.max(0, finiteNumber(trade?.quantity));
    const fees = Math.max(0, finiteNumber(trade?.fees));
    const sellPrice = trade?.sellPrice === '' || trade?.sellPrice === null || trade?.sellPrice === undefined
      ? null : Math.max(0, finiteNumber(trade.sellPrice));
    const sellDate = trade?.sellDate ? String(trade.sellDate) : '';
    const manual = trade?.mode === 'manual';
    const hasManual = trade?.manualPnl !== '' && trade?.manualPnl != null;
    const leverage = Math.max(1, finiteNumber(trade?.leverage, 1));
    const closed = sellDate.length > 0 && (manual ? hasManual : sellPrice !== null);
    const certificate = trade?.instrument === 'certificate';
    const invested = certificate ? Math.max(0, finiteNumber(trade?.stake)) + fees / 2 : buyPrice * quantity / leverage + fees / 2;
    const pnl = manual ? (hasManual ? finiteNumber(trade.manualPnl) : null)
      : closed ? (sellPrice - buyPrice) * quantity * (!certificate && trade?.direction === 'short' ? -1 : 1) - fees : null;
    const hasManualReturn = trade?.manualReturn !== '' && trade?.manualReturn != null;
    const returnPct = manual && hasManualReturn ? finiteNumber(trade.manualReturn)
      : pnl !== null && invested > 0 ? pnl / invested * 100 : null;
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
    const assetMap = new Map();
    closed.forEach(trade => {
      const name = String(trade.asset || 'Unbekannt').trim();
      const key = name.toLocaleLowerCase() + '|' + trade.metrics.currency;
      if (!assetMap.has(key)) assetMap.set(key, { name, symbol:trade.symbol || '', currency: trade.metrics.currency, trades: 0, wins: 0, losses: 0, flat: 0, pnl: 0 });
      const a = assetMap.get(key);
      a.trades++; a.pnl += trade.metrics.pnl;
      if (trade.metrics.pnl > 0) a.wins++;
      else if (trade.metrics.pnl < 0) a.losses++;
      else a.flat++;
    });
    const assetStats = [...assetMap.values()].map(a => ({ ...a, winRate: a.wins / a.trades * 100 }))
      .sort((a,b) => b.winRate - a.winRate || b.trades - a.trades || a.name.localeCompare(b.name));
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
      if (!strategyMap.has(key)) strategyMap.set(key, { strategy: name, currency: trade.metrics.currency, trades: 0, winners: 0, pnl: 0, returnTotal: 0, returnCount: 0, grossProfit: 0, grossLoss: 0 });
      const group = strategyMap.get(key);
      group.trades += 1;
      group.pnl += trade.metrics.pnl;
      if (trade.metrics.returnPct !== null) { group.returnTotal += trade.metrics.returnPct; group.returnCount++; }
      if (trade.metrics.pnl > 0) { group.winners += 1; group.grossProfit += trade.metrics.pnl; }
      if (trade.metrics.pnl < 0) group.grossLoss += Math.abs(trade.metrics.pnl);
    });
    const strategies = [...strategyMap.values()].map((group) => ({
      ...group,
      winRate: group.trades ? group.winners / group.trades * 100 : 0,
      averageReturn: group.returnCount ? group.returnTotal / group.returnCount : null,
      profitFactor: group.grossLoss > 0 ? group.grossProfit / group.grossLoss : null
    })).sort((a, b) => a.strategy.localeCompare(b.strategy));
    return {
      total: rows.length,
      open: rows.length - closed.length,
      closed: closed.length,
      winners: winners.length,
      losers: losers.length,
      winRate: closed.length ? winners.length / closed.length * 100 : null,
      averageReturn: closed.some(t => t.metrics.returnPct !== null) ? closed.filter(t => t.metrics.returnPct !== null).reduce((sum, trade) => sum + trade.metrics.returnPct, 0) / closed.filter(t => t.metrics.returnPct !== null).length : null,
      bestTrade: closed.filter(t => t.metrics.returnPct !== null).reduce((best, t) => !best || t.metrics.returnPct > best.metrics.returnPct ? t : best, null),
      worstTrade: closed.filter(t => t.metrics.returnPct !== null).reduce((worst, t) => !worst || t.metrics.returnPct < worst.metrics.returnPct ? t : worst, null),
      currencies: Object.values(currencies),
      strategies, assetStats,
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

  return { emptyDepot, normalizeDepots, calculateWeights, calculatePlan, calculatePortfolio, calculateTransactions, calculateTrade, analyzeTrades, simulateCompound, convertEurUsd, macroBias };
});

const assert = require('node:assert/strict');
const Core = require('../site/core.js');

const rows = [
  { date: '2026-01-02T10:00:00', type: 'BUY', isin: 'IE0000000001', name: 'Global ETF', amount: -100, pnl: null, netAmount: -101 },
  { date: '2026-02-02T10:00:00', type: 'BUY', isin: 'IE0000000001', name: 'Global ETF', amount: -50, pnl: null, netAmount: -51 },
  { date: '2026-03-02T10:00:00', type: 'SELL', isin: 'IE0000000001', name: 'Global ETF', amount: 80, pnl: -10, netAmount: 79 },
  { date: '2026-03-03T10:00:00', type: 'SELL', isin: 'US0000000002', name: 'Single Stock', amount: 40, pnl: null, netAmount: -0.85 },
  { date: '2026-03-04T10:00:00', type: 'CORPORATE_ACTION', isin: 'IE0000000001', name: 'Global ETF', amount: 0.5, pnl: 0.5, netAmount: 0.5 },
  { date: '2026-03-05T10:00:00', type: 'INTEREST', isin: '', name: '', amount: 1.25, pnl: 1.25, netAmount: 1.25 },
  { date: '2026-03-06T10:00:00', type: 'TAX_OPTIMIZATION', isin: '', name: '', amount: 0, pnl: null, netAmount: 0 }
];

const summary = Core.summarizeBrokerTransactions(rows);
assert.equal(summary.importedRows, 7);
assert.equal(summary.assetCount, 2);
assert.equal(summary.recognizedCount, 7);
assert.equal(summary.ignoredCount, 0);
assert.equal(summary.totals.buyCount, 2);
assert.equal(summary.totals.sellCount, 2);
assert.equal(summary.totals.buyVolume, 150);
assert.equal(summary.totals.sellVolume, 120);
assert.equal(summary.totals.realizedPnl, -10);
assert.equal(summary.totals.sellPnlCount, 1);
assert.equal(summary.totals.sellPnlMissing, 1);
assert.equal(summary.totals.buyNet, -152);
assert.equal(summary.totals.sellNet, 78.15);
assert.equal(summary.totals.corporateActionCount, 1);
assert.equal(summary.totals.corporateActionPnl, 0.5);
assert.equal(summary.totals.interestCount, 1);
assert.equal(summary.totals.interestAmount, 1.25);
assert.equal(summary.totals.taxOptimizationCount, 1);
assert.equal(summary.totals.taxOptimizationNet, 0);
assert.equal(summary.assets[0].isin, 'IE0000000001');
assert.equal(summary.assets[0].buyCount, 2);
assert.equal(summary.assets[0].sellCount, 1);
assert.equal(summary.assets[0].realizedPnl, -10);
assert.equal(summary.assets[1].sellNet, -0.85);
assert.equal(summary.periodStart, '2026-01-02T10:00:00');
assert.equal(summary.periodEnd, '2026-03-06T10:00:00');

const parsed = Core.parseCsvDocument(
  'Datum,Transaktionen,ISIN,Name,Total,Gewinn/Verlust,Summe\n' +
  '"2026-12-01T10:00:00","BUY","IE0000000001","Global ETF","-125,00","","-126,00"\n' +
  '"2026-12-02T10:00:00","SELL","IE0000000001","Global ETF","145,00","20,00","144,00"\n'
);
assert.equal(parsed.headers[1], 'Transaktionen');
const parsedRows = parsed.rows.map(cells => ({
  date: cells[0], type: cells[1], isin: cells[2], name: cells[3],
  amount: Core.parseLocalizedNumber(cells[4]),
  pnl: Core.parseLocalizedNumber(cells[5]),
  netAmount: Core.parseLocalizedNumber(cells[6])
}));
const fromCsv = Core.summarizeBrokerTransactions(parsedRows);
assert.equal(fromCsv.totals.buyVolume, 125);
assert.equal(fromCsv.totals.sellVolume, 145);
assert.equal(fromCsv.totals.realizedPnl, 20);

console.log('BROKER HISTORY TEST OK: grouping, BUY/SELL volumes, realized P/L, missing P/L rows, corporate actions, interest and German CSV decimals.');

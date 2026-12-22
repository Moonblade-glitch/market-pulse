const assert = require('node:assert/strict');
const Core = require('../site/core.js');

const headers = Core.NORMALIZED_BROKER_HEADERS;
const make = (values) => headers.map(key => values[key] ?? '');
const rows = [
  make({record_type:'TRANSACTION',date:'2025-01-02',isin:'IE0000000001',name:'Global ETF',transaction_type:'BUY',quantity:'10',price_per_unit:'10',gross_amount:'100',fees:'1',currency:'EUR'}),
  make({record_type:'TRANSACTION',date:'2026-02-02',isin:'IE0000000001',name:'Global ETF',transaction_type:'SELL',quantity:'5',price_per_unit:'12',gross_amount:'60',fees:'1',currency:'EUR'}),
  make({record_type:'TRANSACTION',date:'2026-03-02',isin:'IE0000000001',name:'Global ETF',transaction_type:'DIVIDEND',gross_amount:'2',cash_flow:'2',currency:'EUR'}),
  make({record_type:'TRANSACTION',date:'2026-04-02',isin:'IE0000000001',name:'Global ETF',transaction_type:'FEE',gross_amount:'0.5',cash_flow:'-0.5',currency:'EUR'}),
  make({record_type:'POSITION',snapshot_date:'2026-12-20',isin:'IE0000000001',name:'Global ETF',quantity:'5',current_price:'13',market_value:'65',cost_basis_total:'50.5',currency:'EUR'})
];
const summary = Core.analyzeNormalizedBrokerData({headers, rows}, 2026);
assert.equal(summary.kind, 'normalized-marketpulse-v1');
assert.equal(summary.importedRows, 5);
assert.equal(summary.transactionCount, 4);
assert.equal(summary.positionRecordCount, 1);
assert.equal(summary.openPositionCount, 1);
assert.equal(summary.portfolioValueEur, 65);
assert.equal(summary.portfolioCostBasisEur, 50.5);
assert.equal(summary.unrealizedPnlEur, 14.5);
assert.equal(summary.realizedPnlYtdEur, 8.5);
assert.equal(summary.dividendsYtdEur, 2);
assert.equal(summary.feesYtdEur, 0.5);
assert.equal(summary.yearResultEur, 10);
assert.equal(summary.assets[0].quantity, 5);
assert.equal(summary.assets[0].weightPct, 100);
assert.equal(summary.assets[0].realizedPnlYtdEur, 8.5);

const derived = Core.analyzeNormalizedBrokerData({headers, rows: rows.slice(0, 2)}, 2026);
assert.equal(derived.openPositionCount, 1);
assert.equal(derived.assets[0].quantity, 5);
assert.equal(derived.assets[0].marketValue, null, 'Transactions must not be mistaken for a current market quote.');
assert.equal(derived.portfolioValueEur, null);
assert.equal(derived.assets[0].costBasisEur, 50.5);
assert.equal(derived.realizedPnlYtdEur, 8.5);

const foreignRows = [make({record_type:'POSITION',snapshot_date:'2026-12-20',isin:'US0000000001',name:'US Stock',quantity:'2',current_price:'50',market_value:'100',cost_basis_total:'80',currency:'USD'})];
const foreign = Core.analyzeNormalizedBrokerData({headers, rows: foreignRows}, 2026);
assert.equal(foreign.openPositionCount, 1);
assert.equal(foreign.portfolioValueEur, null, 'Non-EUR value without FX must not be converted or included in EUR total.');
assert.equal(foreign.assets[0].weightPct, null);
assert.ok(foreign.warnings.some(w => w.includes('EUR-Wechselkurs')));

const converted = Core.analyzeNormalizedBrokerData({headers, rows:[make({record_type:'POSITION',snapshot_date:'2026-12-20',isin:'US0000000002',name:'USD ETF',quantity:'2',current_price:'50',market_value:'100',cost_basis_total:'80',currency:'USD',fx_rate_to_eur:'0.92'})]}, 2026);
assert.equal(converted.portfolioValueEur, 92, 'Foreign-currency position must use the supplied EUR FX rate.');

const missingCurrency = Core.analyzeNormalizedBrokerData({headers, rows:[make({record_type:'POSITION',snapshot_date:'2026-12-20',isin:'US0000000003',name:'Currency Missing',quantity:'2',current_price:'50',market_value:'100',cost_basis_total:'80'})]}, 2026);
assert.equal(missingCurrency.portfolioValueEur, null, 'Missing currency must not silently be treated as EUR.');

const otherRow = make({record_type:'TRANSACTION',date:'2026-05-01',isin:'IE0000000001',name:'Global ETF',transaction_type:'UNKNOWN_ACTION',quantity:'1',gross_amount:'1',currency:'EUR',notes:'private free text'});
const otherSummary = Core.analyzeNormalizedBrokerData({headers, rows:[otherRow]}, 2026);
assert.ok(otherSummary.warnings.some(w => w.includes('OTHER')) || otherSummary.warnings.some(w => w.includes('Datensätze')));
assert.equal(otherSummary.assets[0]?.notes, undefined, 'Free-text notes from the AI file must not be persisted in the aggregated portfolio result.');

assert.throws(() => Core.analyzeNormalizedBrokerData({headers: ['record_type', 'date'], rows: []}, 2026), /Fehlende Spalten/);
console.log('NORMALIZED BROKER TEST OK: strict schema, FIFO realized P/L, position snapshots, current holdings, market values, weighting, EUR conversion guard, missing-data warnings and safe aggregation.');

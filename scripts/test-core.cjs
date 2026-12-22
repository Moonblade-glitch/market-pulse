const assert = require('node:assert/strict');
const Core = require('../site/core.js');

const portfolio = Core.calculatePortfolio([
  { id: 'a', name: 'World ETF', currentValue: 700, costBasis: 700, targetPct: 60 },
  { id: 'b', name: 'Nasdaq ETF', currentValue: 300, costBasis: 300, targetPct: 40 }
]);
assert.equal(portfolio.total, 1000);
assert.equal(portfolio.count, 2);
assert.equal(portfolio.targetsValid, true);
assert.equal(portfolio.positions[0].currentPct, 70);
assert.equal(portfolio.positions[0].breakEvenPct, 70);
assert.equal(portfolio.positions[0].currentRebalanceValue, -100);
assert.equal(portfolio.positions[1].currentRebalanceValue, 100);
assert.equal(portfolio.breakEvenValid, true);
assert.equal(portfolio.totalCostBasis, 1000);
assert.equal(portfolio.unrealizedPnl, 0);
assert.equal(portfolio.top3Pct, 100);

// The key use case: a position is only 3.33% today but 5% of the portfolio at its own break-even value.
const breakEvenPortfolio = Core.calculatePortfolio([
  { id: 'a', name: 'Position A', currentValue: 600, costBasis: 1000, targetPct: 5 },
  { id: 'b', name: 'Other holdings', currentValue: 17400, costBasis: 19000, targetPct: 95 }
]);
assert.ok(Math.abs(breakEvenPortfolio.positions[0].currentPct - 3.3333333333) < 1e-8);
assert.equal(breakEvenPortfolio.positions[0].breakEvenPct, 5);
assert.ok(Math.abs(breakEvenPortfolio.positions[0].currentRebalanceValue - 300) < 1e-8);
assert.equal(breakEvenPortfolio.positions[0].breakEvenRebalanceValue, 0);
assert.equal(breakEvenPortfolio.unrealizedPnl, -2000);
assert.equal(breakEvenPortfolio.unrealizedPnlPct, -10);

const incompleteBasis = Core.calculatePortfolio([
  { name: 'A', currentValue: 600, costBasis: 1000, targetPct: 50 },
  { name: 'B', currentValue: 400, costBasis: '', targetPct: 50 }
]);
assert.equal(incompleteBasis.costBasisComplete, false);
assert.equal(incompleteBasis.breakEvenValid, false);
assert.equal(incompleteBasis.positions[0].breakEvenPct, null);

const invalidTargets = Core.calculatePortfolio([
  { name: 'A', currentValue: 500, costBasis: 500, targetPct: 60 },
  { name: 'B', currentValue: 500, costBasis: 500, targetPct: 50 }
]);
assert.equal(invalidTargets.targetsValid, false);
assert.equal(invalidTargets.targetSum, 110);
const zeroValueTargets = Core.calculatePortfolio([
  { name: 'Cash', currentValue: 0, costBasis: 0, targetPct: 100 }
]);
assert.equal(zeroValueTargets.targetsValid, false);

const noReturn = Core.simulateCompound({ startCapital: 1000, monthlyContribution: 100, annualReturnPct: 0, years: 1 });
assert.equal(noReturn.finalValue, 2200);
assert.equal(noReturn.invested, 2200);
const growth = Core.simulateCompound({ startCapital: 1000, monthlyContribution: 0, annualReturnPct: 10, years: 1 });
assert.ok(Math.abs(growth.finalValue - 1100) < 1e-8);

const fx = Core.convertEurUsd({ eurAmount: 1000, buyRate: 1.15, sellRate: 1.10, feePct: 0 });
assert.ok(Math.abs(fx.usdReceived - 1150) < 1e-8);
assert.ok(Math.abs(fx.eurReturned - 1045.4545454545) < 1e-8);
assert.ok(Math.abs(fx.profitPct - 4.54545454545) < 1e-8);

const macro = Core.macroBias({ rates: 'fall', inflation: 'fall', growth: 'strong' });
assert.equal(macro.length, 6);
assert.ok(macro.some(item => item.asset === 'Silber'));



const semicolonCsv = Core.parseCsvDocument('\uFEFFWertpapier;Marktwert EUR;Zielgewichtung\r\n"World ETF; Acc";1.234,56;70\r\nNasdaq ETF;2.345,67;30');
assert.equal(semicolonCsv.delimiter, ';');
assert.equal(semicolonCsv.headers[0], 'Wertpapier');
assert.equal(semicolonCsv.rows.length, 2);
assert.equal(semicolonCsv.rows[0][0], 'World ETF; Acc');
assert.equal(Core.parseLocalizedNumber('1.234,56 €'), 1234.56);
assert.equal(Core.parseLocalizedNumber('1,234.56 USD'), 1234.56);
assert.equal(Core.parseLocalizedNumber('(123,45)'), -123.45);
assert.equal(Core.parseLocalizedNumber('—'), null);
assert.throws(() => Core.parseCsvDocument('Wertpapier;Marktwert'), /mindestens eine Datenzeile/);
assert.throws(() => Core.parseCsvDocument('A;B\n1;2', { maxBytes: 2 }), error => error instanceof RangeError && /größer als/.test(error.message));
assert.equal(Core.CSV_MAX_BYTES, 50 * 1024 * 1024);
assert.equal(Core.CSV_MAX_DATA_ROWS, 100000);

(async () => {
  const largeCsv = 'Wertpapier;Marktwert EUR\n' + Array.from({ length: 100000 }, (_, i) => `ETF ${i + 1};${i + 1},00`).join('\n');
  const progressValues = [];
  const largeParsed = await Core.parseCsvDocumentAsync(largeCsv, {}, value => progressValues.push(value));
  assert.equal(largeParsed.rows.length, 100000, 'The async parser must accept 100,000 data rows.');
  assert.equal(largeParsed.rows[99999][0], 'ETF 100000');
  assert.equal(progressValues[0], 0);
  assert.equal(progressValues[progressValues.length - 1], 100);
  const boundaryPrefix = 'Name;Value\n';
  const boundaryXCount = 32768 - 1 - (boundaryPrefix.length + 1);
  const boundaryName = `${'x'.repeat(boundaryXCount)}\"x`;
  const boundaryCsv = `${boundaryPrefix}\"${'x'.repeat(boundaryXCount)}\"\"x\";1\nShort;2`;
  const boundaryParsed = await Core.parseCsvDocumentAsync(boundaryCsv, { chunkSize: 32768 });
  assert.equal(boundaryParsed.rows[0][0], boundaryName, 'Quoted escaped quotes across a parser chunk boundary must remain intact.');
  const tooManyRows = 'A;B\n' + Array.from({ length: 100001 }, (_, i) => `R${i};${i}`).join('\n');
  await assert.rejects(() => Core.parseCsvDocumentAsync(tooManyRows), /mehr als 100\.000 Datenzeilen/);
  console.log('ASYNC CSV SCALE TEST OK: 50 MB / 100,000-row defaults, yielding parser, progress callbacks, and row safety limit.');
})().catch(error => { console.error(error); process.exitCode = 1; });

console.log('CORE TEST OK: current/break-even portfolio weighting, rebalancing, P&L, compound interest, EUR/USD, macro, and local CSV parser/number formats.');

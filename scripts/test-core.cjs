const assert = require('node:assert/strict');
const Core = require('../site/core.js');

const initialDepots = Core.normalizeDepots([]);
const bookings = [
  {type:'buy', date:'2026-01-01', quantity:10, price:2},
  {type:'buy', date:'2026-01-02', quantity:10, price:3},
  {type:'sell', date:'2026-01-03', quantity:5, price:4},
  {type:'sell', date:'2026-01-04', quantity:15, price:5}
];
assert.equal(Core.calculateTrade({transactions:bookings}).pnl, 45);
assert.equal(Core.calculateTrade({transactions:bookings}).closed, true);
assert.equal(Core.calculateTrade({transactions:bookings.slice(0,3)}).remaining, 15);
assert.ok(Core.calculateTransactions([{type:'sell',date:'2026-01-01',quantity:1,price:2}]).error);
const certificate = Core.calculateTrade({ instrument:'certificate', direction:'short', stake:1000, buyPrice:0.5, sellPrice:1.5, quantity:2000, leverage:5, sellDate:'2026-01-02' });
assert.equal(certificate.pnl, 2000);
assert.equal(certificate.returnPct, 200);
const shortTrade = Core.calculateTrade({ direction:'short', buyPrice:100, sellPrice:90, quantity:2, sellDate:'2026-01-02', leverage:5 });
assert.equal(shortTrade.pnl, 20);
assert.equal(shortTrade.returnPct, 50);
const manualTrade = { asset:'Test', mode:'manual', manualPnl:-25, sellDate:'2026-01-02', currency:'EUR' };
assert.equal(Core.calculateTrade(manualTrade).pnl, -25);
const assetResults = Core.analyzeTrades([manualTrade, { ...manualTrade, manualPnl:50 }]);
assert.equal(assetResults.assetStats[0].winRate, 50);
assert.equal(assetResults.assetStats[0].losses, 1);
assert.equal(initialDepots.length, 1);
assert.equal(initialDepots[0].positions.length, 0);
const weights = Core.calculateWeights([{name:'A', currentPct: 60, targetPct: 40}, {name:'B', currentPct: 40, targetPct: 60}], 10000);
assert.equal(weights.currentValid, true);
assert.equal(weights.targetValid, true);
assert.equal(weights.positions[0].currentPct, 60);
assert.equal(weights.positions[0].targetPct, 40);
assert.equal(weights.total, 10000);
const valued = Core.calculateWeights([{name:'A', actualValue:6000, targetPct:50}, {name:'B', actualValue:4000, targetPct:50}], 123);
assert.equal(valued.total, 10000);
assert.equal(valued.positions[0].currentPct, 60);
assert.equal(valued.currentValid, true);
assert.equal(valued.totalComplete, true);
const partial = Core.calculateWeights([{name:'A', actualValue:6000}, {name:'B'}], 123);
assert.equal(partial.total, 6000);
assert.equal(partial.totalComplete, false);
assert.equal(partial.currentValid, false);
assert.equal(Core.calculateWeights([{name:'A', actualValue:0}], '').totalComplete, true);
const withCash = Core.calculateWeights([{name:'A', actualValue:8000, targetPct:80}], '', {cashValue:2000, cashTargetPct:20});
assert.equal(withCash.total, 10000);
assert.equal(withCash.positions[1].name, 'Cash');
assert.equal(withCash.positions[1].currentPct, 20);
assert.equal(withCash.currentValid && withCash.targetValid, true);
const plan = Core.calculatePlan([{name:'A', actualValue:1000, targetPct:30}], 10000);
assert.equal(plan.positions[0].currentPct, 10);
assert.equal(plan.cashValue, 9000);
assert.equal(plan.positions[1].currentPct, 90);
assert.equal(plan.positions[1].targetPct, 70);
assert.equal(plan.currentValid && plan.targetValid, true);
assert.equal(Core.calculatePlan([{name:'A', actualValue:11000, targetPct:30}], 10000).currentValid, false);
assert.equal(Core.calculatePlan([{name:'A', actualValue:1000, targetPct:100}, {name:'B', targetPct:10}], 10000).targetValid, false);
const migratedDepots = Core.normalizeDepots([{ id: 'old', name: 'ETF', currentValue: 500, targetPct: 100 }]);
assert.equal(migratedDepots.length, 1);
assert.equal(migratedDepots[0].positions[0].plannedValue, 500);
assert.equal(migratedDepots[0].positions[0].currentPct, '');
assert.equal(migratedDepots[0].plannedBudget, 500);
assert.deepEqual(Core.normalizeDepots(JSON.parse(JSON.stringify(migratedDepots))), migratedDepots);

const portfolio = Core.calculatePortfolio([
  { id: 'a', name: 'World ETF', currentValue: 700, targetPct: 60 },
  { id: 'b', name: 'Nasdaq ETF', currentValue: 300, targetPct: 40 }
]);
assert.equal(portfolio.total, 1000);
assert.equal(portfolio.count, 2);
assert.equal(portfolio.targetsValid, true);
assert.equal(portfolio.positions[0].currentPct, 70);
assert.equal(portfolio.positions[0].valueGap, -100);
assert.equal(portfolio.positions[1].valueGap, 100);
assert.equal(portfolio.top3Pct, 100);

const invalidTargets = Core.calculatePortfolio([
  { name: 'A', currentValue: 500, targetPct: 60 },
  { name: 'B', currentValue: 500, targetPct: 50 }
]);
assert.equal(invalidTargets.targetsValid, false);
assert.equal(invalidTargets.targetSum, 110);
const zeroValueTargets = Core.calculatePortfolio([
  { name: 'Cash', currentValue: 0, targetPct: 100 }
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

const tradeCalc = Core.calculateTrade({ buyDate: '2025-01-01', sellDate: '2025-01-11', buyPrice: 100, sellPrice: 120, quantity: 10, fees: 20, currency: 'USD' });
assert.equal(tradeCalc.closed, true);
assert.equal(tradeCalc.pnl, 180);
assert.equal(tradeCalc.holdingDays, 10);
assert.ok(Math.abs(tradeCalc.returnPct - (180 / 1010 * 100)) < 1e-10);
const tradeStats = Core.analyzeTrades([
  { id: 't1', asset: 'A', strategy: 'Trend', currency: 'USD', buyDate: '2025-01-01', sellDate: '2025-01-11', buyPrice: 100, sellPrice: 120, quantity: 10, fees: 20 },
  { id: 't2', asset: 'B', strategy: 'Trend', currency: 'USD', buyDate: '2025-01-01', sellDate: '2025-01-20', buyPrice: 100, sellPrice: 90, quantity: 10, fees: 0 },
  { id: 't3', asset: 'C', strategy: 'Breakout', currency: 'EUR', buyDate: '2025-01-01', buyPrice: 50, quantity: 2, fees: 0 }
]);
assert.equal(tradeStats.total, 3);
assert.equal(tradeStats.closed, 2);
assert.equal(tradeStats.open, 1);
assert.equal(tradeStats.winRate, 50);
assert.equal(tradeStats.strategies.length, 1);
assert.equal(tradeStats.strategies[0].strategy, 'Trend');
assert.equal(tradeStats.strategies[0].profitFactor, 1.8);
assert.equal(tradeStats.currencies.find(item => item.currency === 'USD').pnl, 80);

console.log('CORE TEST OK: portfolio, compound interest, EUR/USD, macro scenarios, manual trade P&L, holding period, currency split and strategy statistics.');

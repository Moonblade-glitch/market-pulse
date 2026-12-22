const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'site/index.html'), 'utf8');
const app = fs.readFileSync(path.join(root, 'site/app.js'), 'utf8');
const coreSource = fs.readFileSync(path.join(root, 'site/core.js'), 'utf8');
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
assert.equal(new Set(ids).size, ids.length, 'Duplicate HTML IDs.');
for (const required of ['portfolio', 'wealth', 'fx', 'macro', 'intermarket', 'cheatsheets', 'knowledge']) {
  assert.ok(html.includes(`id="${required}"`), `Missing section ${required}.`);
}
for (const required of ['add-position', 'portfolio-total', 'portfolio-investment-summary', 'breakeven-status', 'csv-cost-column', 'broker-history-csv-file', 'marketpulse-ai-prompt', 'marketpulse-ai-copy', 'broker-history-rows', 'broker-history-sort', 'broker-history-filter', 'broker-history-view-status', 'compound-chart', 'fx-profit', 'macro-results', 'knowledge-search']) {
  assert.ok(html.includes(`id=\"${required}\"`), `Missing UI element ${required}.`);
}
assert.ok(!/https?:\/\/[^\"']+\.js/i.test(html), 'No remote JavaScript may be loaded.');
assert.ok(!/fetch\s*\(|XMLHttpRequest|WebSocket|EventSource/i.test(app + coreSource), 'The client code must not request external data.');
for (const required of ['#portfolio', '#wealth', '#fx', '#macro', '#intermarket', '#cheatsheets', '#knowledge']) {
  assert.ok(html.includes(`feature-card feature-`) && html.includes(`href=\"${required}\"`), `Missing feature shortcut ${required}.`);
}
assert.ok(html.includes('Harmonic Patterns'), 'Harmonic cheat sheet is missing.');
assert.ok(html.includes('ABC-Korrekturen'), 'ABC correction cheat sheet is missing.');
assert.ok(html.includes('Intermarket'), 'Intermarket section is missing.');
assert.ok(html.includes('DEINE CSV-DATEI WIRD NICHT HOCHGELADEN.'), 'The prominent local-only positions CSV notice is missing.');
assert.ok(html.includes('id=\"portfolio-csv-file\"'), 'The portfolio CSV file picker is missing.');
assert.ok(html.includes('id=\"broker-history-csv-file\"'), 'The standardized broker file picker is missing.');
assert.ok(html.includes('DATENSCHUTZ BEIM KI-SCHRITT') && html.includes('an den von dir gewählten KI-Anbieter übertragen'), 'External AI data-transfer warning is missing.');
assert.ok(html.includes('Die aufbereitete CSV wird nicht hochgeladen.'), 'Local-only normalized import warning is missing.');
assert.ok(html.includes('marketpulse_import_v2.csv') && html.includes('record_type;date;snapshot_date;isin;symbol;name;transaction_type'), 'The fixed v2 normalized CSV prompt/schema is missing.');
assert.ok(!html.includes('broker-date-column') && !html.includes('broker-history-currency'), 'Standardized broker import must not require manual mapping or currency selection.');
assert.ok(html.includes('50 MB') && html.includes('100.000 Datenzeilen'), 'The CSV size and row limits should be documented in the UI.');
assert.ok(html.includes('id=\"csv-import-progress-bar\"'), 'CSV processing progress UI is missing.');
assert.ok(html.includes('id=\"portfolio-page-next\"') && html.includes('id=\"target-page-next\"'), 'Large portfolio tables must be paginated.');
assert.ok(html.includes('id=\"csv-name-column\"') && html.includes('id=\"csv-value-column\"') && html.includes('id=\"csv-cost-column\"'), 'Positions CSV column mapping controls are missing.');
assert.ok(html.includes('Gewicht Einstand') && html.includes('broker-history-sort') && html.includes('broker-history-filter'), 'Broker report comparison controls are missing.');
assert.ok(html.includes('Bei Break-even') && html.includes('Kauf / Verkauf bei Break-even'), 'The portfolio break-even comparison table is missing.');
assert.ok(html.includes('data-sector=\"portfolio\"') && html.includes('data-sector=\"knowledge\"'), 'The sector menu is missing.');
assert.ok(html.includes('aria-label=\"Bereich auswählen\"'), 'The sector navigation menu is not labelled.');
assert.ok(app.includes('file.text()'), 'CSV must be read with the browser File API.');
assert.ok(app.includes('window.indexedDB') && app.includes('marketPulsePortfolioDB'), 'IndexedDB must be the primary local store for larger portfolios.');
assert.ok(app.includes('Core.parseCsvDocumentAsync') && app.includes('updateCsvProgress'), 'CSV parsing must be asynchronous and show progress.');
assert.ok(app.includes('Core.analyzeNormalizedBrokerData') && app.includes('marketpulse_import_v2.csv'), 'Normalized broker data analysis is not wired into the UI.');
assert.ok(app.includes('marketpulse-ai-copy') && app.includes('clipboard.writeText'), 'The prompt copy action is missing.');
assert.ok(!app.includes('mapped.slice(0, 500)'), 'CSV import must not silently truncate positions at 500.');
assert.ok(!/fetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource/i.test(app + coreSource), 'The client code must not transmit selected files or request external data.');
assert.ok(html.includes('lokal in diesem Browser'), 'Local-only portfolio storage note missing.');

class FakeElement {
  constructor(id) {
    this.id = id; this.textContent = ''; this.innerHTML = ''; this.value = '';
    this.style = { background: '', setProperty() {} };
    this.classList = { add() {}, remove() {}, toggle() {} };
    this.listeners = {};
    this.dataset = {};
  }
  addEventListener(type, callback) { this.listeners[type] = callback; }
  querySelectorAll() { return []; }
  setAttribute() {}
  closest() { return null; }
}
const elements = new Map(ids.map(id => [id, new FakeElement(id)]));
elements.get('compound-start').value = '10000';
elements.get('compound-monthly').value = '250';
elements.get('compound-return').value = '7';
elements.get('compound-years').value = '30';
elements.get('compound-inflation').value = '2';
elements.get('fx-eur').value = '1000';
elements.get('fx-buy').value = '1.15';
elements.get('fx-sell').value = '1.10';
elements.get('fx-fee').value = '0';
elements.get('macro-rates').value = 'stable';
elements.get('macro-inflation').value = 'stable';
elements.get('macro-growth').value = 'stable';
const localStore = new Map([['marketPulsePortfolioV4', JSON.stringify([
  { id: 'a', name: 'Position A', currentValue: 600, costBasis: 1000, targetPct: 5 },
  { id: 'b', name: 'Other holdings', currentValue: 17400, costBasis: 19000, targetPct: 95 }
])]]);
const fakeWindow = { MarketPulseCore: require('../site/core.js'), confirm: () => true };
const context = {
  window: fakeWindow,
  document: { getElementById: id => elements.get(id) || null },
  localStorage: {
    getItem: key => localStore.has(key) ? localStore.get(key) : null,
    setItem: (key, value) => localStore.set(key, value),
    removeItem: key => localStore.delete(key)
  },
  Intl, Math, Number, String, Array, Object, JSON, Date, Set, console
};
vm.runInNewContext(app, context, { timeout: 5000 });
assert.ok(elements.get('compound-final').textContent.includes('€'), 'Compound calculator did not render.');
assert.ok(elements.get('compound-chart').innerHTML.includes('<svg'), 'Compound scenario chart did not render.');
assert.ok(elements.get('fx-usd-value').textContent.includes('1.150,00'), 'EUR/USD USD conversion did not render.');
assert.ok(elements.get('fx-end-value').textContent.includes('1.045,45'), 'EUR/USD round trip did not render.');
assert.ok(elements.get('fx-profit').textContent.includes('45,45'), 'EUR/USD profit did not render.');
assert.ok(elements.get('macro-results').innerHTML.includes('Silber'), 'Macro simulator did not render all assets.');
assert.ok(elements.get('knowledge-grid').innerHTML.includes('ROIC'), 'Financial key figures did not render.');
assert.ok(elements.get('portfolio-investment-summary').textContent.includes('−2.000,00'), 'Unrealized portfolio loss did not render.');
assert.ok(elements.get('breakeven-status').textContent.includes('20.000,00'), 'Break-even total did not render.');
assert.ok(elements.get('target-rows').innerHTML.includes('3,33 %') && elements.get('target-rows').innerHTML.includes('5,00 %'), 'Current and break-even portfolio weights did not render.');
assert.ok(elements.get('target-rows').innerHTML.includes('+300,00'), 'Current rebalancing gap did not render.');
console.log('SMOKE TEST OK: unique page structure, local-only architecture, holdings and broker-history CSV import, privacy notices, realized P/L analysis UI, current/break-even portfolio comparison, compound chart, EUR/USD example, macro simulator, and key-figure glossary.');

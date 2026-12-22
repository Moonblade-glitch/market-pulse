const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'site/index.html'), 'utf8');
const app = fs.readFileSync(path.join(root, 'site/app.js'), 'utf8');
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);

class FakeElement {
  constructor(id) {
    this.id = id;
    this.textContent = '';
    this.innerHTML = '';
    this.value = '';
    this.files = [];
    this.dataset = {};
    this.disabled = false;
    this.className = '';
    this.listeners = {};
    this.attributes = {};
    this.style = { background: '', setProperty: () => {} };
    this.classNames = new Set();
    this.classList = {
      add: name => this.classNames.add(name),
      remove: name => this.classNames.delete(name),
      toggle: (name, force) => {
        if (force === undefined ? !this.classNames.has(name) : force) this.classNames.add(name);
        else this.classNames.delete(name);
      },
      contains: name => this.classNames.has(name)
    };
  }
  addEventListener(type, callback) { this.listeners[type] = callback; }
  setAttribute(name, value) { this.attributes[name] = value; }
  querySelectorAll() { return []; }
  closest() { return null; }
}

const elements = new Map(ids.map(id => [id, new FakeElement(id)]));
const localStore = new Map();
const windowObject = { MarketPulseCore: require('../site/core.js'), confirm: () => true };
const context = {
  window: windowObject,
  document: { getElementById: id => elements.get(id) || null },
  localStorage: {
    getItem: key => localStore.has(key) ? localStore.get(key) : null,
    setItem: (key, value) => localStore.set(key, value),
    removeItem: key => localStore.delete(key)
  },
  Intl, Math, Number, String, Array, Object, JSON, Date, Set, console,
  setTimeout, clearTimeout
};
vm.runInNewContext(app, context, { timeout: 5000 });

(async () => {
  const csv = [
    'Datum,Transaktionen,ISIN,Name,Total,Gewinn/Verlust,Summe',
    '"2026-01-02T10:00:00","BUY","IE0000000001","Global ETF","-100,00","","-101,00"',
    '"2026-02-02T10:00:00","BUY","IE0000000001","Global ETF","-50,00","","-51,00"',
    '"2026-03-02T10:00:00","SELL","IE0000000001","Global ETF","80,00","-10,00","79,00"',
    '"2026-03-03T10:00:00","SELL","US0000000002","Single Stock","40,00","","39,00"',
    '"2026-03-04T10:00:00","INTEREST","","","1,25","1,25","1,25"',
    '"2026-03-05T10:00:00","TAX_OPTIMIZATION","","","0,00","","0,00"'
  ].join('\r\n');

  elements.get('broker-history-currency').value = 'EUR';
  const fileInput = elements.get('broker-history-csv-file');
  fileInput.files = [{
    name: 'broker-transactions.csv',
    type: 'text/csv',
    size: Buffer.byteLength(csv),
    text: async () => csv
  }];

  await fileInput.listeners.change({ target: fileInput });
  assert.equal(elements.get('broker-type-column').value, '1');
  assert.equal(elements.get('broker-isin-column').value, '2');
  assert.equal(elements.get('broker-amount-column').value, '4');
  assert.equal(elements.get('broker-pnl-column').value, '5');
  assert.equal(elements.get('broker-net-column').value, '6');
  assert.equal(elements.get('broker-history-import-button').disabled, false);

  await elements.get('broker-history-import-button').listeners.click();
  const saved = JSON.parse(localStore.get('marketPulseBrokerHistoryV1'));
  assert.equal(saved.assetCount, 2);
  assert.equal(saved.currency, 'EUR');
  assert.equal(saved.totals.buyCount, 2);
  assert.equal(saved.totals.sellCount, 2);
  assert.equal(saved.totals.realizedPnl, -10);
  assert.equal(saved.totals.sellPnlMissing, 1);
  assert.equal(saved.totals.interestCount, 1);
  assert.equal(saved.totals.taxOptimizationCount, 1);
  assert.equal(elements.get('broker-history-realized-pnl').textContent.includes('10,00'), true);
  assert.equal(elements.get('broker-history-rows').innerHTML.includes('Global ETF'), true);
  assert.equal(elements.get('broker-history-report').classList.contains('hidden'), false);
  assert.ok(elements.get('broker-history-save-status').textContent.includes('Originaldatei nicht gespeichert'));
  console.log('BROKER HISTORY UI TEST OK: local file selection, auto column mapping, realized P/L aggregation, local-only persistence and report rendering.');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});

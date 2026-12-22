const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'site/index.html'), 'utf8');
const app = fs.readFileSync(path.join(root, 'site/app.js'), 'utf8');
const core = require('../site/core.js');
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);

class FakeElement {
  constructor(id) {
    this.id = id; this.textContent = ''; this.innerHTML = ''; this.value = '';
    this.files = []; this.dataset = {}; this.disabled = false; this.attributes = {};
    this.listeners = {}; this.style = { background: '', setProperty() {} };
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
  removeAttribute(name) { delete this.attributes[name]; }
  querySelectorAll() { return []; }
  closest() { return null; }
  focus() {}
  select() {}
}

const elements = new Map(ids.map(id => [id, new FakeElement(id)]));
const localStore = new Map();
let copiedText = '';
const windowObject = {
  MarketPulseCore: core,
  confirm: () => true,
  location: { hash: '' },
  navigator: { clipboard: { writeText: async text => { copiedText = text; } } },
  addEventListener() {}
};
const documentObject = {
  body: { classList: { add() {}, toggle() {} } },
  getElementById: id => elements.get(id) || null,
  querySelectorAll: () => [],
  execCommand: () => true
};
const context = {
  window: windowObject, document: documentObject,
  localStorage: {
    getItem: key => localStore.has(key) ? localStore.get(key) : null,
    setItem: (key, value) => localStore.set(key, value),
    removeItem: key => localStore.delete(key)
  },
  Intl, Math, Number, String, Array, Object, JSON, Date, Set, Map, TextEncoder, console,
  setTimeout, clearTimeout, Promise
};
vm.runInNewContext(app, context, { timeout: 5000 });
const promptMatch = html.match(/<textarea id=\"marketpulse-ai-prompt\"[^>]*>([\s\S]*?)<\/textarea>/);
elements.get('marketpulse-ai-prompt').value = promptMatch ? promptMatch[1] : '';

(async () => {
  assert.ok(elements.has('marketpulse-ai-prompt'));
  await elements.get('marketpulse-ai-copy').listeners.click();
  assert.ok(copiedText.includes('marketpulse_import_v1.csv'));
  assert.ok(copiedText.includes('record_type;date;snapshot_date;isin'));
  assert.ok(copiedText.includes('Nichts auslassen, zusammenfassen, schätzen oder erfinden.'));
  assert.ok(copiedText.includes('Aktuelle Kurse und Marktwerte niemals schätzen.'));
  assert.ok(copiedText.split(/\s+/).filter(Boolean).length <= 180, 'The on-page AI prompt should stay concise.');
  assert.ok(html.includes('DATENSCHUTZ BEIM KI-SCHRITT'));
  assert.ok(html.includes('Die aufbereitete CSV wird nicht hochgeladen.'));

  const headers = core.NORMALIZED_BROKER_HEADERS;
  const row = values => headers.map(key => values[key] ?? '');
  const csv = [
    headers.join(';'),
    row({record_type:'TRANSACTION',date:'2025-01-02',isin:'IE0000000001',name:'Global ETF',transaction_type:'BUY',quantity:'10',price_per_unit:'10',gross_amount:'100',fees:'1',currency:'EUR'}).join(';'),
    row({record_type:'TRANSACTION',date:'2026-02-02',isin:'IE0000000001',name:'Global ETF',transaction_type:'SELL',quantity:'5',price_per_unit:'12',gross_amount:'60',fees:'1',currency:'EUR'}).join(';'),
    row({record_type:'POSITION',snapshot_date:'2026-12-20',isin:'IE0000000001',name:'Global ETF',quantity:'5',current_price:'13',market_value:'65',cost_basis_total:'50.5',currency:'EUR'}).join(';')
  ].join('\r\n');
  const input = elements.get('broker-history-csv-file');
  input.files = [{ name:'marketpulse_import_v1.csv', type:'text/csv', size:Buffer.byteLength(csv), text:async()=>csv }];
  await input.listeners.change({target:input});
  const saved = JSON.parse(localStore.get('marketPulseBrokerHistoryV1'));
  assert.equal(saved.kind, 'normalized-marketpulse-v1');
  assert.equal(saved.openPositionCount, 1);
  assert.equal(saved.portfolioValueEur, 65);
  assert.equal(saved.yearResultEur, 8.5);
  assert.ok(elements.get('broker-history-report').classList.contains('hidden') === false);
  assert.ok(elements.get('broker-history-rows').innerHTML.includes('Global ETF'));
  assert.ok(elements.get('broker-history-rows').innerHTML.includes('65,00'));
  assert.ok(elements.get('broker-history-save-status').textContent.includes('nicht gespeichert'));
  console.log('BROKER NORMALIZER UI TEST OK: prompt copy, privacy copy, fixed-schema upload, local-only summary persistence and holdings report rendering.');
})().catch(error => { console.error(error); process.exitCode = 1; });

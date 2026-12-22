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
    this.id = id; this.textContent = ''; this.innerHTML = ''; this.value = ''; this.disabled = false;
    this.files = []; this.dataset = {}; this.listeners = {}; this.attributes = {};
    this.style = { background: '', setProperty() {} };
    const classes = new Set();
    this.classList = {
      add: value => classes.add(value),
      remove: value => classes.delete(value),
      toggle: (value, force) => {
        const shouldAdd = force === undefined ? !classes.has(value) : Boolean(force);
        if (shouldAdd) classes.add(value); else classes.delete(value);
        return shouldAdd;
      },
      contains: value => classes.has(value)
    };
  }
  addEventListener(type, callback) { this.listeners[type] = callback; }
  querySelectorAll() { return []; }
  setAttribute(name, value) { this.attributes[name] = value; }
  removeAttribute(name) { delete this.attributes[name]; }
  closest() { return null; }
}

(async () => {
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
  const localStore = new Map();
  const bodyClasses = new Set();
  const fakeWindow = {
    MarketPulseCore: require('../site/core.js'),
    confirm: () => true,
    location: { hash: '' },
    addEventListener() {},
    scrollTo() {}
  };
  const document = {
    body: { classList: { add: value => bodyClasses.add(value), toggle: (value, force) => force ? bodyClasses.add(value) : bodyClasses.delete(value) } },
    getElementById: id => elements.get(id) || null,
    querySelectorAll: () => []
  };
  const context = {
    window: fakeWindow,
    document,
    localStorage: {
      getItem: key => localStore.has(key) ? localStore.get(key) : null,
      setItem: (key, value) => localStore.set(key, value),
      removeItem: key => localStore.delete(key)
    },
    Intl, Math, Number, String, Array, Object, JSON, Date, Set, console, Promise, setTimeout, clearTimeout
  };
  vm.runInNewContext(app, context, { timeout: 5000 });

  const fileInput = elements.get('portfolio-csv-file');
  fileInput.files = [{ name: 'zu-gross.csv', size: 50 * 1024 * 1024 + 1, type: 'text/csv', text: async () => 'A;B\n1;2' }];
  await fileInput.listeners.change({ target: fileInput });
  assert.ok(elements.get('csv-import-message').textContent.includes('50 MB'), 'Files larger than 50 MB should be rejected with a clear message.');

  fileInput.files = [{
    name: 'beispiel-depot.csv', size: 120, type: 'text/csv',
    text: async () => '\uFEFFWertpapier;Marktwert EUR;Einstandswert EUR;Zielgewichtung\r\n"World ETF; Acc";1.234,56;1.500,00;70\r\nBond ETF;765,44;800,00;30'
  }];
  await fileInput.listeners.change({ target: fileInput });
  assert.equal(fileInput.value, '', 'The file input reference should be cleared after reading.');
  assert.equal(elements.get('csv-name-column').value, '0', 'The name column should be detected.');
  assert.equal(elements.get('csv-value-column').value, '1', 'The market value column should be detected.');
  assert.equal(elements.get('csv-cost-column').value, '2', 'The acquisition cost column should be detected.');
  assert.equal(elements.get('csv-target-column').value, '3', 'The target weight column should be detected.');
  assert.equal(elements.get('csv-import-button').disabled, false, 'Valid rows should enable import.');
  assert.ok(elements.get('csv-preview-rows').innerHTML.includes('1.234,56'), 'The preview should format German decimal values.');
  assert.ok(elements.get('csv-preview-rows').innerHTML.includes('1.500,00'), 'The preview should include acquisition costs.');
  assert.equal(elements.get('csv-import-progress-bar').value, 100, 'The CSV progress indicator should reach 100% after parsing.');
  elements.get('csv-import-button').listeners.click();
  const saved = JSON.parse(localStore.get('marketPulsePortfolioV4'));
  assert.equal(saved.length, 2, 'Only the two mapped positions should be saved.');
  assert.equal(saved[0].name, 'World ETF; Acc');
  assert.equal(saved[0].currentValue, 1234.56);
  assert.equal(saved[0].costBasis, 1500);
  assert.equal(saved[0].targetPct, 70);
  assert.equal(saved[1].currentValue, 765.44);
  assert.equal(saved[1].costBasis, 800);
  assert.equal(elements.get('portfolio-rows').innerHTML.includes('World ETF; Acc'), true);

  const manyLines = ['Wertpapier;Marktwert EUR;Einstandswert EUR;Zielgewichtung'];
  for (let i = 0; i < 600; i += 1) manyLines.push(`Test ETF ${i + 1};${i + 10},00;${i + 12},00;`);
  fileInput.files = [{ name: 'broker-bestand.csv', size: manyLines.join('\r\n').length, type: 'text/csv', text: async () => manyLines.join('\r\n') }];
  await fileInput.listeners.change({ target: fileInput });
  assert.equal(elements.get('csv-import-button').disabled, false, 'A CSV with more than 500 valid positions should be accepted.');
  elements.get('csv-import-button').listeners.click();
  const expandedSaved = JSON.parse(localStore.get('marketPulsePortfolioV4'));
  assert.equal(expandedSaved.length, 602, 'All 600 imported positions should be kept; no hidden 500-row truncation.');
  assert.equal(elements.get('portfolio-page-status').textContent.includes('602 Positionen'), true, 'Large portfolios should use the position pager.');
  console.log('CSV UI TEST OK: local file selection, mapped columns, >500 positions, paged portfolio display, and local-only storage.');
})().catch(error => { console.error(error); process.exitCode = 1; });

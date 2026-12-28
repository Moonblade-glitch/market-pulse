const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'site/index.html'), 'utf8');
const app = fs.readFileSync(path.join(root, 'site/app.js'), 'utf8');
const coreSource = fs.readFileSync(path.join(root, 'site/core.js'), 'utf8');
const authSource = fs.readFileSync(path.join(root, 'site/auth.js'), 'utf8');
const schema = fs.readFileSync(path.join(root, 'supabase/schema.sql'), 'utf8');
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
for (const tag of (html + app).match(/<input\b[^>]*\btype="number"[^>]*>/g) || []) {
  if (tag.includes('id="compound-years"')) continue;
  assert.ok(tag.includes('step="any"'), 'Decimal number input must allow arbitrary steps: ' + tag);
}
assert.equal(new Set(ids).size, ids.length, 'Duplicate HTML IDs.');
for (const required of ['home-view', 'portfolio', 'wealth', 'fx', 'macro', 'intermarket', 'cheatsheets', 'knowledge', 'portfolio-planner', 'portfolio-journal', 'portfolio-wiki', 'trade-form', 'wiki-form', 'account-dialog', 'auth-recovery']) {
  assert.ok(html.includes(`id="${required}"`), `Missing section/view ${required}.`);
}
for (const required of ['add-position', 'portfolio-total', 'compound-chart', 'fx-profit', 'macro-results', 'knowledge-search', 'trade-rows', 'journal-winrate', 'strategy-performance-rows', 'auth-signup', 'auth-login', 'auth-update-password', 'wiki-cancel', 'trade-cancel']) {
  assert.ok(html.includes(`id="${required}"`), `Missing UI element ${required}.`);
}
assert.ok(html.includes('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2'), 'Supabase JS client CDN must be loaded for optional accounts.');
assert.ok(!/https?:\/\/(?!cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js)[^"']+\.js/i.test(html), 'Only the Supabase client CDN may be loaded as remote JavaScript.');
assert.ok(!/fetch\s*\(|XMLHttpRequest|WebSocket|EventSource/i.test(app + coreSource), 'The client code must not request external data.');
for (const required of ['#portfolio', '#wealth', '#fx', '#macro', '#intermarket', '#cheatsheets', '#knowledge']) {
  assert.ok(html.includes(`href="${required}"`), `Missing navigation shortcut ${required}.`);
}
assert.ok(html.includes('Harmonic Patterns'), 'Harmonic cheat sheet is missing.');
assert.ok(html.includes('ABC-Korrekturen'), 'ABC correction cheat sheet is missing.');
assert.ok(html.includes('Intermarket'), 'Intermarket section is missing.');
assert.ok(html.includes('Dein Wunschdepot und deine Ist-Verteilung'), 'The portfolio purpose explanation is missing.');
assert.ok(html.includes('dein aktuelles Gewicht'), 'The portfolio should be described as a manual purchase plan.');
assert.ok(!/marketpulse_import|CSV-Upload/i.test(html + app + coreSource), 'No CSV import controls or converter logic may remain.');
assert.ok(html.includes('accept="application/json,.json"'), 'Only the workspace JSON backup importer should be present.');
assert.ok(schema.includes('enable row level security') && schema.includes('auth.uid()'), 'Supabase schema must enforce per-user row-level access.');
assert.ok(authSource.includes('signUp') && authSource.includes('signInWithPassword') && authSource.includes('updateUser'), 'Supabase registration, login and password recovery must be implemented.');
assert.ok(html.includes('lokal in diesem Browser'), 'Local-only portfolio storage note missing.');
assert.ok(app.includes('function activateView'), 'Independent view navigation is missing.');
assert.ok(app.includes('function renderTrades') && app.includes('function renderWiki'), 'Manual strategy journal and strategy wiki must render.');
assert.ok(app.includes('function loadCloudWorkspace') && app.includes('user_workspaces'), 'Authenticated cloud workspace sync is missing.');

class FakeClassList {
  constructor(initial = []) { this.values = new Set(initial); }
  add(value) { this.values.add(value); }
  remove(value) { this.values.delete(value); }
  toggle(value, force) {
    if (force === true) this.values.add(value);
    else if (force === false) this.values.delete(value);
    else if (this.values.has(value)) this.values.delete(value);
    else this.values.add(value);
    return this.values.has(value);
  }
  contains(value) { return this.values.has(value); }
}
class FakeElement {
  constructor(id, href = '', classes = []) {
    this.id = id; this.href = href; this.textContent = ''; this.innerHTML = ''; this.value = '';
    this.style = { background: '', setProperty() {} };
    this.classList = new FakeClassList(classes);
    this.listeners = {}; this.dataset = {}; this.attributes = {};
  }
  addEventListener(type, callback) { this.listeners[type] = callback; }
  querySelectorAll() { return []; }
  setAttribute(name, value) { this.attributes[name] = value; }
  removeAttribute(name) { delete this.attributes[name]; }
  getAttribute(name) { return name === 'href' ? this.href : this.attributes[name] ?? null; }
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
const navigationLinks = [
  new FakeElement('nav-portfolio', '#portfolio', ['top-nav-link']),
  new FakeElement('nav-wealth', '#wealth', ['top-nav-link']),
  new FakeElement('nav-fx', '#fx', ['top-nav-link']),
  new FakeElement('nav-macro', '#macro', ['top-nav-link']),
  new FakeElement('nav-intermarket', '#intermarket', ['top-nav-link']),
  new FakeElement('nav-cheatsheets', '#cheatsheets', ['top-nav-link']),
  new FakeElement('nav-knowledge', '#knowledge', ['top-nav-link']),
  new FakeElement('card-portfolio', '#portfolio', ['feature-card']),
  new FakeElement('card-wealth', '#wealth', ['feature-card'])
];
const brand = new FakeElement('brand', '#top', ['brand']);
const localStore = new Map();
const fakeWindow = {
  MarketPulseCore: require('../site/core.js'),
  MarketPulseAuth: { configured: false, subscribe: callback => callback(null) },
  confirm: () => true,
  location: { hash: '' },
  history: { pushState: (_state, _title, hash) => { fakeWindow.location.hash = hash; } },
  addEventListener() {},
  scrollTo() {}
};
const context = {
  window: fakeWindow,
  document: {
    getElementById: id => elements.get(id) || null,
    querySelectorAll: selector => selector === '.top-nav a, .feature-card' ? navigationLinks : [],
    querySelector: selector => selector === '.brand' ? brand : null
  },
  localStorage: {
    getItem: key => localStore.has(key) ? localStore.get(key) : null,
    setItem: (key, value) => localStore.set(key, value),
    removeItem: key => localStore.delete(key)
  },
  Intl, Math, Number, String, Array, Object, JSON, Date, Set, console
};
localStore.set('marketPulseFxRatesV1', JSON.stringify({ rates: { EUR: 1, USD: 1.10 }, date: '2026-12-24', checked: Date.now() }));
vm.runInNewContext(fs.readFileSync(path.join(root, 'site/fx.js'), 'utf8'), context, { timeout: 5000 });
vm.runInNewContext(app, context, { timeout: 5000 });
assert.equal(elements.get('home-view').classList.contains('hidden'), false, 'Home overview should be visible initially.');
for (const id of ['portfolio', 'wealth', 'fx', 'macro', 'intermarket', 'cheatsheets', 'knowledge']) {
  assert.equal(elements.get(id).classList.contains('hidden'), true, `${id} should be hidden initially.`);
}
assert.ok(elements.get('depot-select').innerHTML.includes('Wunschdepot 1'));
elements.get('depot-create').listeners.click();
let savedDepots = JSON.parse(localStore.get('marketPulsePortfolioV4'));
assert.equal(savedDepots.length, 2);
assert.equal(savedDepots[0].positions.length, 0);
elements.get('depot-name').value = 'Mein Testdepot';
elements.get('depot-rename').listeners.click();
savedDepots = JSON.parse(localStore.get('marketPulsePortfolioV4'));
assert.equal(savedDepots[1].name, 'Mein Testdepot');
elements.get('depot-select').listeners.change({ target: { value: savedDepots[0].id } });
elements.get('add-position').listeners.click();
elements.get('add-position').listeners.click();
const positions = JSON.parse(localStore.get('marketPulsePortfolioV4'))[0].positions;
positions.forEach((position, i) => {
  for (const [field, value] of [['name', 'Position ' + i], ['actualValue', i ? '4000' : '1000'], ['targetPct', i ? '60' : '30']]) {
    const input = { dataset: { field }, value, closest: () => ({ dataset: { rowId: position.id } }) };
    elements.get('portfolio-rows').listeners.input({ target: { closest: () => input } });
  }
});
elements.get('depot-planned-budget').listeners.input({ target: { value: '10000' } });
assert.equal(elements.get('depot-cash-value').value, '5000');
assert.ok(elements.get('target-status').textContent.includes('Cash ergänzt'));
assert.ok(elements.get('target-rows').innerHTML.includes('10,00 %'));
assert.ok(elements.get('target-rows').innerHTML.includes('Cash'));
elements.get('depot-select').listeners.change({ target: { value: savedDepots[1].id } });
elements.get('depot-delete').listeners.click();
const weightSaved = JSON.parse(localStore.get('marketPulsePortfolioV4'))[0];
assert.equal(weightSaved.positions[0].actualValue, 1000);
assert.equal(weightSaved.positions[0].targetPct, 30);
assert.equal(weightSaved.plannedBudget, 10000);
navigationLinks[0].listeners.click({ preventDefault() {} });
assert.equal(elements.get('home-view').classList.contains('hidden'), true, 'Home overview should hide after choosing a tool.');
assert.equal(elements.get('portfolio').classList.contains('hidden'), false, 'Selected portfolio view should be visible.');
assert.equal(elements.get('wealth').classList.contains('hidden'), true, 'Unselected tool should remain hidden.');
assert.equal(fakeWindow.location.hash, '#portfolio', 'Selected view should be reflected in the URL hash.');
brand.listeners.click({ preventDefault() {} });
assert.equal(elements.get('home-view').classList.contains('hidden'), false, 'Brand should return to the overview.');
assert.equal(elements.get('portfolio').classList.contains('hidden'), true, 'Portfolio should hide when returning to the overview.');
assert.equal(fakeWindow.location.hash, '#top', 'Overview should be reflected in the URL hash.');

assert.ok(elements.get('compound-final').textContent.includes('€'), 'Compound calculator did not render.');
assert.ok(elements.get('compound-chart').innerHTML.includes('<svg'), 'Compound scenario chart did not render.');
assert.ok(elements.get('fx-usd-value').textContent.includes('1.150,00'), 'EUR/USD USD conversion did not render.');
assert.ok(elements.get('fx-end-value').textContent.includes('1.045,45'), 'EUR/USD round trip did not render.');
assert.ok(elements.get('fx-profit').textContent.includes('45,45'), 'EUR/USD profit did not render.');
assert.ok(elements.get('macro-results').innerHTML.includes('Silber'), 'Macro simulator did not render all assets.');
assert.ok(elements.get('knowledge-grid').innerHTML.includes('ROIC'), 'Financial key figures did not render.');
console.log('SMOKE TEST OK: unique structure, seven independent tool views, Investment Lab tabs, manual strategy journal/wiki, account UI scaffolding, Supabase RLS schema, calculators and glossary.');

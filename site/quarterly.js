(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const number = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 });
  const money = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  const labels = { new: 'Neukauf', increase: 'Erhöht', reduce: 'Reduziert', exit: 'Vollständig verkauft', unchanged: 'Unverändert' };
  const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const signed = (n) => (n > 0 ? '+' : '') + number.format(n);
  // People publicly associated with the firms, including founders and former leaders.
  const people = {
    '1423053': 'Ken Griffin', '1167557': 'Cliff Asness',
    '1067983': 'Warren Buffett / Greg Abel', '1273087': 'Izzy Englander',
    '1164508': 'Peter Rathjens / John Campbell / William Albaugh',
    '1009207': 'David E. Shaw', '200217': 'Davis-Familie',
    '763212': 'Theo Kolokotrones / Alfred Mordecai', '1179392': 'David Siegel / John Overdeck',
    '1318757': 'Paul Marshall / Ian Wace', '1088875': 'Tom Slater / James Anderson',
    '1603466': 'Steve Cohen', '1218710': 'Dmitry Balyasny',
    '1037389': 'Jim Simons', '1135730': 'Philippe / Thomas Laffont',
    '1697233': 'Rajiv Jain', '1510387': 'Joel Greenblatt',
    '1647251': 'Chris Hohn', '1103804': 'Andreas Halvorsen',
    '1747057': 'Daniel Sundheim', '2026053': 'Bill Ackman',
    '1791786': 'Paul Singer', '1350694': 'Ray Dalio',
    '1167483': 'Chase Coleman', '1697748': 'Cathie Wood',
    '1061165': 'Stephen Mandel', '1387322': 'Alexander Sacerdote',
    '1541617': 'Brad Gerstner', '1034524': 'Dan Davidowitz',
    '1029160': 'George Soros', '1765681': 'Josh Kushner',
    '1656456': 'David Tepper', '1418814': 'Mason Morfit / Jeffrey Ubben',
    '1602189': 'Marc Stad', '1517137': 'Jeffrey Smith',
    '1040273': 'Daniel Loeb', '1112520': 'Charles Akre',
    '1709323': 'Li Lu', '1345471': 'Nelson Peltz',
    '2045724': 'Leopold Aschenbrenner', '1056831': 'Bruce Berkowitz',
    '1729829': 'Pierre-Yves Morlat', '1036325': 'Chris Davis',
    '1595082': 'Tony Yoseloff / Thomas Kempner', '1138995': 'Larry Robbins',
    '1061768': 'Seth Klarman', '1536411': 'Stanley Druckenmiller',
    '1562087': 'Peter Thiel', '923093': 'Paul Tudor Jones', '921669': 'Carl Icahn'
  };
  const personFor = (cik) => people[cik] || '';
  const managerLabel = (m) => m.name + (personFor(m.cik) ? ' · ' + personFor(m.cik) : '');
  let metadata = null;
  let comparisons = [];
  let limit = 100;
  let loading = false;
  let loaded = false;
  let searchTimer;

  const favoriteKey = 'market-pulse-13f-favorites-v1';
  function readFavorites() {
    try {
      const value = JSON.parse(localStorage.getItem(favoriteKey) || '[]');
      return new Set(Array.isArray(value) ? value.filter((id) => typeof id === 'string') : []);
    } catch { return new Set(); }
  }
  let favorites = readFavorites();
  function matchesCategory(manager, category) {
    return category === 'all' || (category === 'favorites' ? favorites.has(manager.cik) : manager.category === category);
  }

  function render() {
    if (!loaded) return;
    const manager = $('quarterly-manager').value;
    const status = $('quarterly-status-filter').value;
    const sort = $('quarterly-sort').value;
    const direction = $('quarterly-direction').value === 'asc' ? 1 : -1;
    const query = $('quarterly-search').value.trim().toLocaleLowerCase('de-DE');
    const category = $('quarterly-category').value;
    const selected = comparisons.filter((m) => (matchesCategory(m, category)) && (manager === 'all' || m.cik === manager));
    const missing = selected.filter((m) => !m.comparable).length;
    const rows = selected.flatMap((m) => m.rows).filter((r) => {
      if (status === 'buy' && !['new', 'increase'].includes(r.status)) return false;
      if (status === 'sell' && !['reduce', 'exit'].includes(r.status)) return false;
      if (!['all', 'buy', 'sell'].includes(status) && r.status !== status) return false;
      return !query || [r.issuer, r.cusip, r.managerName, r.person, r.className].join(' ').toLocaleLowerCase('de-DE').includes(query);
    });
    rows.sort((a, b) => {
      let difference;
      if (sort === 'name') difference = a.issuer.localeCompare(b.issuer, 'de');
      else if (sort === 'shares') difference = Math.abs(a.delta) - Math.abs(b.delta);
      else if (sort === 'status') {
        const order = ['unchanged', 'reduce', 'exit', 'increase', 'new'];
        difference = order.indexOf(a.status) - order.indexOf(b.status);
      }
      else {
        if (a.volume == null && b.volume != null) return 1;
        if (b.volume == null && a.volume != null) return -1;
        difference = (a.volume || 0) - (b.volume || 0);
      }
      return direction * difference || a.issuer.localeCompare(b.issuer, 'de') || a.managerName.localeCompare(b.managerName, 'de');
    });
    $('quarterly-summary').textContent = `${number.format(rows.length)} passende Positionen · ${selected.length} Manager${missing ? ` · ${missing} ohne vergleichbare Bestände` : ''}. Die Sortierung nach Volumen verwendet geschätzte Quartalswerte.`;
    const favoriteButton = $('quarterly-favorite');
    const isFavorite = favorites.has(manager);
    favoriteButton.disabled = manager === 'all' || !manager;
    favoriteButton.setAttribute('aria-pressed', String(isFavorite));
    favoriteButton.textContent = isFavorite ? '★ Favorit entfernen' : '☆ Favorit speichern';
    if (category === 'favorites' && !selected.length) {
      $('quarterly-summary').textContent = 'Noch keine Favoriten gespeichert. Wähle unter Fondsmanager einen Manager und speichere ihn als Favoriten.';
    }
    const body = $('quarterly-rows');
    body.innerHTML = rows.length ? rows.slice(0, limit).map((r) => {
      const link = `https://www.sec.gov/Archives/edgar/data/${encodeURIComponent(r.cik)}/${encodeURIComponent(r.accession.replace(/-/g, ''))}/`;
      const color = r.delta > 0 ? 'insider-buy' : r.delta < 0 ? 'insider-sell' : '';
      return `<tr><td>${escape(r.managerName)}${r.person ? '<span class="insider-symbol">' + escape(r.person) + '</span>' : ''}</td><td><span class="insider-company">${escape(r.issuer || 'Unbekannt')}</span><span class="insider-symbol">${escape(r.cusip)} · ${escape(r.className)}${r.putCall ? ' · ' + escape(r.putCall) : ''}</span></td><td class="${color}">${labels[r.status]}</td><td>${number.format(r.previous)}</td><td>${number.format(r.current)}</td><td class="${color}">${signed(r.delta)}</td><td>${r.volume == null ? '—' : money.format(r.volume)}</td><td><a class="insider-sec-link" href="${escape(link)}" target="_blank" rel="noopener noreferrer">Original ↗</a></td></tr>`;
    }).join('') : '<tr><td colspan="8" class="empty-table">Keine passenden Positionen vorhanden.</td></tr>';
    $('quarterly-more').hidden = rows.length <= limit;
    $('quarterly-more').textContent = `Weitere Positionen anzeigen (${number.format(Math.max(0, rows.length - limit))} übrig)`;
  }

  function populateManagers() {
    if (!metadata) return;
    const category = $('quarterly-category').value;
    const selector = $('quarterly-manager');
    const previous = selector.value;
    const managers = (metadata.managers || []).filter((m) => matchesCategory(m, category));
    selector.innerHTML = '<option value="all">Alle ausgewählten Manager</option>' + managers.map((m) =>
      `<option value="${escape(m.cik)}">${m.category === 'bank' ? 'Bank' : 'Fonds'} #${m.rank} · ${escape(managerLabel(m))}${favorites.has(m.cik) ? ' ★' : ''}</option>`).join('');
    selector.value = [...selector.options].some((option) => option.value === previous) ? previous : 'all';
  }

  async function load(force = false) {
    if (loading || (loaded && !force)) return;
    loading = true;
    $('quarterly-refresh').disabled = true;
    $('quarterly-summary').textContent = 'Quartalsvergleich wird geladen …';
    try {
      const suffix = force ? `?v=${Date.now()}` : '';
      const metaResponse = await fetch(`data/13f-managers.json${suffix}`, { cache: force ? 'no-store' : 'default' });
      if (!metaResponse.ok) throw new Error(`HTTP ${metaResponse.status}`);
      const nextMeta = await metaResponse.json();
      const response = await fetch(`data/13f-comparison.json?v=${encodeURIComponent(nextMeta.generatedAt || Date.now())}`, { cache: force ? 'no-store' : 'default' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (data.currentPeriod !== nextMeta.currentPeriod || data.previousPeriod !== nextMeta.previousPeriod || data.snapshotGeneratedAt !== nextMeta.generatedAt) throw new Error('Quartalsdaten sind noch nicht synchron');
      metadata = nextMeta;
      const managers = new Map((metadata.managers || []).map((m) => [m.cik, m]));
      comparisons = (data.managers || []).map((m) => ({
        cik: m.cik, comparable: m.comparable, category: managers.get(m.cik)?.category,
        rows: (m.rows || []).map(([issuer, cusip, className, putCall, status, previous, current, volume, accession]) => ({
          cik: m.cik, managerName: managers.get(m.cik)?.name || m.cik, person: personFor(m.cik), issuer: String(issuer || ''), cusip: String(cusip || ''),
          className, putCall, status, previous, current, delta: current - previous, volume, accession: String(accession || '')
        }))
      }));
      populateManagers();
      $('quarterly-period').textContent = `${metadata.previousPeriod || '—'} → ${metadata.currentPeriod || '—'}`;
      loaded = true;
      limit = 100;
      render();
    } catch (error) {
      $('quarterly-summary').textContent = `Quartalsvergleich konnte nicht geladen werden (${error.message}).`;
      if (!loaded) $('quarterly-rows').innerHTML = '<tr><td colspan="8" class="empty-table">13F-Daten derzeit nicht erreichbar.</td></tr>';
    } finally {
      loading = false;
      $('quarterly-refresh').disabled = false;
    }
  }

  const reset = () => { limit = 100; render(); };
  $('quarterly-favorite').addEventListener('click', () => {
    const id = $('quarterly-manager').value;
    if (!id || id === 'all') return;
    const wasFavorite = favorites.has(id);
    if (wasFavorite) favorites.delete(id); else favorites.add(id);
    try { localStorage.setItem(favoriteKey, JSON.stringify([...favorites])); } catch {
      if (wasFavorite) favorites.add(id); else favorites.delete(id);
      $('quarterly-summary').textContent = 'Favoriten konnten in diesem Browser nicht dauerhaft gespeichert werden.';
      return;
    }
    populateManagers();
    reset();
  });
  window.addEventListener('storage', (event) => {
    if (event.key === favoriteKey) { favorites = readFavorites(); populateManagers(); reset(); }
  });
  $('quarterly-category').addEventListener('change', () => { populateManagers(); reset(); });
  ['quarterly-manager', 'quarterly-status-filter', 'quarterly-sort', 'quarterly-direction'].forEach((id) => $(id).addEventListener('change', reset));
  $('quarterly-search').addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(reset, 150); });
  $('quarterly-more').addEventListener('click', () => { limit += 100; render(); });
  $('quarterly-refresh').addEventListener('click', () => load(true));
  document.querySelectorAll('a[href="#quartalsvergleich"]').forEach((a) => a.addEventListener('click', () => load()));
  window.addEventListener('popstate', () => { if (location.hash === '#quartalsvergleich') load(); });
  window.addEventListener('hashchange', () => { if (location.hash === '#quartalsvergleich') load(); });
  if (location.hash === '#quartalsvergleich') load();
})();

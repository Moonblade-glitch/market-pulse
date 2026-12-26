# Market Pulse 4.9.0 – Finance & Trading Toolkit

Market Pulse 4.9.0 ist eine statische, browserbasierte Toolbox für persönliche Finanzplanung und technische Marktanalyse. Sie bündelt sieben Bereiche: Portfolioanalyse, Vermögensplanung, EUR/USD-Rechner, Makro-Szenarien, Intermarket-Zusammenhänge, Elliott-/Harmonic-Cheat-Sheets und ein Kennzahlen-Lexikon.

**Keine externen Marktdatenfeeds. Keine API-Schlüssel. Kein Login. Keine Broker-Anbindung und kein Dateiimport.** Besucher erstellen ihren Wunschdepot-Plan vollständig manuell. Alle Rechner verwenden selbst eingegebene Werte und Szenarien. Die Website ist für GitHub Pages ausgelegt. Die sieben Werkzeuge öffnen sich einzeln über die obere Navigation oder die Startübersicht; sie werden nicht mehr untereinander als Endlosseite dargestellt.

Live-Website (bei Veröffentlichung unter dem vorgesehenen Repository): https://moonblade-glitch.github.io/market-pulse/

## GitHub Repository – About

**Empfohlene Description** (für das GitHub-Feld „About“):

> Interactive Finance & Trading Toolkit – Manual Model Portfolio Planner, Compound Interest, EUR/USD Calculator, Macro Scenarios, Intermarket Relationships, Elliott Wave & Harmonic Pattern Cheat Sheets, and a Financial Metrics Glossary. Static, client-side and API-free.

**Empfohlene Topics:**

`personal-finance` · `portfolio-analysis` · `investment-tools` · `compound-interest` · `currency-converter` · `financial-calculator` · `technical-analysis` · `elliott-wave` · `harmonic-patterns` · `macroeconomics` · `intermarket-analysis` · `trading-tools` · `github-pages` · `javascript`

## Die sieben Bereiche

### 1. Portfolio & Allokation – dein manuelles Wunschdepot
Dieser Bereich ist als Vorlage für zukünftige Käufe gedacht. Du baust dein gewünschtes Depot selbst auf und nutzt die Planung, um vor dem Kauf die Aufteilung und Zielgewichte festzulegen.

- ETFs, Aktien oder andere Bausteine manuell mit Namen erfassen.
- Den geplanten Anlagebetrag je Baustein in EUR eintragen.
- Eine Zielgewichtung je Baustein festlegen; zusammen sollten die Zielgewichte 100 % ergeben.
- Geplante Gewichtung, Gesamtvolumen, größten Baustein und Top-3-Anteil berechnen.
- Konzentration über die Gewichte der eingetragenen Positionen einordnen.
- Abweichungen zwischen geplantem Betrag und Zielgewichtung in Prozentpunkten und Euro anzeigen.
- Geplante Verteilung als Donut-Diagramm darstellen.

Die Berechnung verwendet ausschließlich die von dir eingegebenen Planbeträge. Es handelt sich nicht um einen Broker-Abgleich und nicht um ein automatisch aktualisiertes Echtgeld-Depot. Es werden keine Kurse abgerufen. Der Top-3-Anteil und die Konzentrationskennzahl beziehen sich nur auf die von dir angelegten Bausteine; ETF-interne Überschneidungen, Branchen- und Länderexposures werden nicht automatisch durchleuchtet. Betragsdifferenzen sind mathematische Planwerte und berücksichtigen keine Steuern, Gebühren oder Kursbewegungen.

### 2. Zinseszins & Vermögensplanung
- Startkapital, monatliche Sparrate, Rendite, Laufzeit und Inflation eingeben.
- Nominales Endvermögen, Einzahlungen und Wertzuwachs berechnen.
- Kaufkraft des Endvermögens mit der gewählten Inflationsannahme zeigen.
- Drei Renditeszenarien vergleichen: Basisannahme sowie ±2 Prozentpunkte.
- Vermögensentwicklung über die Laufzeit grafisch darstellen.

Die Sparrate wird am Monatsende angenommen. Die angegebene Jahresrendite wird in eine äquivalente monatliche Verzinsung umgerechnet. Es handelt sich um konstante Modellrenditen; Steuern, Gebühren und schwankende Jahresrenditen sind nicht berücksichtigt.

### 3. EUR/USD-Währungsrechner
- EUR-Startbetrag, Kaufkurs und späteren Verkaufskurs eingeben.
- Erhaltenen USD-Betrag und Rücktausch in EUR berechnen.
- Währungsgewinn/-verlust und optionale Gebühren pro Umtausch anzeigen.

EUR/USD bedeutet: Wie viele US-Dollar ein Euro kostet. Sinkt EUR/USD beispielsweise von 1,15 auf 1,10, wird der Euro schwächer und der US-Dollar stärker. Bei unverändertem USD-Anlagewert ist dieser beim Rücktausch mehr EUR wert. Der Rechner isoliert den Währungseffekt; Kursgewinne oder -verluste des Wertpapiers selbst sind nicht enthalten.

### 4. Makro-Szenario-Simulator
- Annahmen für Zinsentwicklung, Inflation und Wirtschaftswachstum auswählen.
- Modellhafte Richtungstendenzen für Aktien, Staatsanleihen, US-Dollar, Gold, Silber und Öl/Rohstoffe anzeigen.

Das ist ein vereinfachtes qualitatives Modell. Die Bewertungslogik ist in `site/core.js` nachvollziehbar hinterlegt. Es ist keine Prognose und ersetzt keine Marktanalyse.

### 5. Intermarket-Zusammenhänge
Kompakte Übersicht typischer Wirkungsrichtungen, unter anderem:
- Schwächerer US-Dollar → häufig Unterstützung für Gold und Silber.
- Sinkende Realrenditen → häufig Unterstützung für Gold.
- Steigende Anleiherenditen → tendenziell fallende Kurse bestehender Anleihen.
- Stärkeres Wachstum → potenziell höhere Nachfrage nach Kupfer, Öl und zyklischen Rohstoffen.
- Risk-off-Phasen → mögliche Nachfrage nach US-Dollar und hochwertigen Staatsanleihen.
- Inflationsüberraschungen → mögliche Unterstützung für Rohstoffe, aber auch höhere Zinserwartungen.

Das sind typische Zusammenhänge und keine festen Regeln. Angebotsschocks, Bewertungen, Liquidität, Positionierung und politische Ereignisse können die Wirkung verändern.

### 6. Elliott-Wave- und Harmonic-Cheat-Sheets
- Elliott-Korrekturen: Zigzag, Double/Triple Zigzag, reguläres Flat, Expanded Flat, Running Flat, Dreiecke sowie Double/Triple Three.
- Harmonic Patterns: Gartley, Bat, Butterfly, Crab, Deep Crab und Cypher mit verbreiteten Fibonacci-Verhältnissen.
- Schematische Skizzen und Hinweise zu PRZ, Musterbestätigung und abweichenden Pattern-Konventionen.

Die Muster- und Fibonacci-Verhältnisse sind verbreitete Lehr-/Definitionskonventionen. Insbesondere bei Harmonic Patterns können Toleranzen und einzelne Projektionsregeln je nach Schule variieren.

### 7. Kennzahlen-Lexikon
Durchsuchbare Kurzbeschreibungen zu Bewertungskennzahlen, Profitabilität, Cashflow, Bilanz, Dividenden, Rendite, Risiko, Makro und Fonds – unter anderem KGV, Forward-KGV, PEG, KBV, ROE, ROIC, EV/EBITDA, FCF, CAGR, Volatilität, Maximum Drawdown, Sharpe Ratio, Realzinsen, Zinskurve, Credit Spread, TER und Tracking Difference.

## Datenschutz und Datenabhängigkeiten

- Kein Login, keine Besucher-Konten und keine Nutzerdatenbank.
- Keine externen Daten-APIs, Kursfeeds oder automatisierten Provider-Abrufe.
- Keine externen JavaScript-CDNs oder Analyse-/Tracking-Skripte.
- Kein CSV-Upload und keine Dateiübertragung.
- Der manuell erstellte Wunschdepot-Plan wird lokal im Browser-Profil über `localStorage` gespeichert. Er wird nicht an GitHub Pages oder einen anderen Server gesendet und nicht zwischen Geräten synchronisiert.
- Dein Wunschdepot bleibt im selben Browser-Profil auch nach einem Website-Deployment erhalten. Ein anderer Browser oder ein anderes Gerät hat einen eigenen, zunächst leeren Speicher.
- Personen mit Zugriff auf dasselbe Browser-Profil können die gespeicherten Planangaben möglicherweise sehen. Über „Zurücksetzen“ lassen sich diese Eingaben löschen.
- GitHub Pages ist der öffentliche Host. Die Bereitstellung selbst ist nicht mit einem privaten oder geschützten Speicher gleichzusetzen.

## Projektstruktur

```text
market-pulse-v4.9.0/
├── .github/
│   └── workflows/
│       └── deploy-pages.yml   # Prüft und veröffentlicht die statische Website
├── scripts/
│   ├── smoke-test.cjs         # UI-/Struktur- und Offline-Prüfung
│   └── test-core.cjs          # Tests der Berechnungsfunktionen
├── site/
│   ├── .nojekyll
│   ├── index.html             # Die Startübersicht und die sieben einzeln aufrufbaren Werkzeugbereiche
│   ├── styles.css
│   ├── core.js                # Reine Berechnungsfunktionen
│   └── app.js                 # UI und lokale Portfolio-Speicherung
├── README.md
├── CHANGELOG.md
└── ANLEITUNG.md               # GitHub-Reset und Einrichtung von Grund auf
```

## Lokal testen

Node.js wird nur für die optionalen Tests benötigt. Die Website selbst benötigt keine Installation und keine Build-Schritte.

```bash
node --check site/core.js
node --check site/app.js
node scripts/test-core.cjs
node scripts/smoke-test.cjs
```

Zum lokalen Anzeigen im Projektordner:

```bash
python -m http.server 8000 --directory site
```

Dann `http://localhost:8000` öffnen.

## GitHub Pages Deployment

Das Workflow-File `.github/workflows/deploy-pages.yml` veröffentlicht die statische Website:
- bei jedem Push auf `main`;
- oder manuell über **Actions → Market Pulse 4.9 - Deploy Individual Tools → Run workflow**.

GitHub Pages muss unter **Settings → Pages → Build and deployment → Source** auf **GitHub Actions** stehen. Der Workflow führt vor der Veröffentlichung Syntax- und Funktionstests aus. Es werden keine API-Secrets und keine Schreibrechte für Repository-Inhalte benötigt.

Die vollständige Anleitung zum Löschen und Neuerstellen des GitHub-Repositorys steht in `ANLEITUNG.md`.

## Fachliche Referenzen

- Elliott Wave International – [Corrective Waves](https://www.elliottwave.com/waveopedia/corrective-waves/)
- StockCharts – [Identifying Elliott Wave Patterns](https://chartschool.stockcharts.com/table-of-contents/market-analysis/elliott-wave-analysis-articles/identifying-elliott-wave-patterns)
- FTMO Academy – [Harmonic Patterns](https://academy.ftmo.com/en/courses/technical-analysis-of-financial-markets/chart-patterns-trading/harmonic-patterns)
- Capital.com – [Harmonic Pattern Ratios](https://www.capital.com/en-int/learn/technical-analysis/harmonic-pattern)

Market Pulse ist ein persönliches Analysewerkzeug und keine Anlageberatung. Ergebnisse hängen von den eingegebenen Annahmen und Werten ab.


## Ansichtswechsel

Die Startseite zeigt eine Übersicht der sieben Werkzeuge. Wird ein Werkzeug über eine Kachel oder die obere Navigation gewählt, wird ausschließlich dieser Bereich angezeigt. Der Schriftzug oben links führt zurück zur Übersicht. Der gewählte Bereich steht im URL-Hash, sodass Browser-Zurück/Vorwärts die Ansicht wechseln kann.

## Möglicher Ausbau: Strategie-Tracker

Ein Strategie-Tracker ist als nächster eigenständiger Funktionsbereich denkbar. Er sollte simulierte Trades getrennt vom Wunschdepot verwalten, damit geplante Allokation und getestete Handelsentscheidungen nicht vermischt werden. Für eine erste Version können Kauf-/Verkaufsdatum, Ticker, Einstiegs-/Ausstiegskurs, Stückzahl bzw. eingesetztes Kapital, Gebühren und Strategie-Notizen manuell erfasst werden. Automatische historische Kurse und echte Backtests benötigen später eine separat ausgewählte, rechtlich nutzbare Marktdatenquelle.

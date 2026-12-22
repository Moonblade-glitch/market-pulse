# Market Pulse 4.5.0 – Finance & Trading Toolkit

Market Pulse ist eine statische, browserbasierte Toolbox für persönliche Finanzplanung und technische Marktanalyse. Sie bündelt sieben Bereiche: Portfolioanalyse, Vermögensplanung, EUR/USD-Rechner, Makro-Szenarien, Intermarket-Zusammenhänge, Elliott-/Harmonic-Cheat-Sheets und ein Kennzahlen-Lexikon.

**Keine externen Marktdatenfeeds. Keine API-Schlüssel. Kein Login. CSV-Import ausschließlich lokal im Browser.** Die Rechner verwenden die Werte und Szenarien, die Besucher selbst eingeben. Die Website ist für GitHub Pages ausgelegt.

Live-Website (bei Veröffentlichung unter dem vorgesehenen Repository): https://moonblade-glitch.github.io/market-pulse/

## GitHub Repository – About

**Empfohlene Description** (für das GitHub-Feld „About“):

> Interactive Finance & Trading Toolkit – Portfolio Allocation, Compound Interest, EUR/USD Calculator, Macro Scenarios, Intermarket Relationships, Elliott Wave & Harmonic Pattern Cheat Sheets, and a Financial Metrics Glossary. Static, client-side and API-free.

**Empfohlene Topics:**

`personal-finance` · `portfolio-analysis` · `investment-tools` · `compound-interest` · `currency-converter` · `financial-calculator` · `technical-analysis` · `elliott-wave` · `harmonic-patterns` · `macroeconomics` · `intermarket-analysis` · `trading-tools` · `github-pages` · `javascript`

## Die sieben Bereiche

### 1. Portfolio & Allokation
- Eigene Positionen manuell mit Name, aktuellem Marktwert und Einstandswert in EUR erfassen. Der Einstandswert ist optional, aber für Gewinn-/Verlust- und Break-even-Vergleiche bei allen Positionen erforderlich.
- Optional Depotbestände aus CSV importieren: Datei lokal auswählen, Spalten für Name, aktuellen Marktwert, Einstandswert und Zielgewichtung zuordnen und Vorschau kontrollieren; nur ausgewählte Spalten werden übernommen. Der Einstandswert muss zu den aktuell noch gehaltenen Anteilen passen, besonders nach Teilverkäufen.
- Zusätzlich Broker-Transaktionshistorien als separaten Import auswerten: Käufe und Verkäufe werden nach ISIN/Wertpapier gruppiert; Kauf-/Verkaufsvolumen, Netto-Buchungen laut CSV und realisierte Gewinne/Verluste aus den Verkaufszeilen werden zusammengefasst. Kapitalmaßnahmen, Zinsen und nicht zugeordnete Buchungen werden getrennt ausgewiesen.
- Optionales Zielgewicht je Position hinterlegen.
- Aktuelle Ist-Gewichtung, Gesamtwert, größte Position und Top-3-Konzentration berechnen.
- Konzentration über die Gewichte der eingetragenen Positionen einordnen.
- Einstandssumme sowie unrealisierte Gewinne/Verluste in Euro und Prozent berechnen.
- Break-even-Gewichtung ermitteln: Jede Position wird dafür mit ihrem hinterlegten Einstandswert angesetzt.
- Zielgewichtung gleichzeitig mit aktueller Ist-Gewichtung und Break-even-Gewichtung vergleichen.
- Soll-Ist-Abweichung in Prozentpunkten und rechnerische Kauf-/Verkaufsbeträge sowohl heute als auch im Break-even-Szenario anzeigen.
- Ist-Verteilung als Donut-Diagramm darstellen.

Die aktuelle Ist-Gewichtung verwendet die eingetragenen Marktwerte. Für den Break-even-Vergleich müssen Einstandswerte für alle Positionen eingetragen sein; fehlt ein Einstandswert, werden Break-even-Gewichte und -Rebalancing-Beträge bewusst nicht angezeigt. Das Break-even-Szenario setzt voraus, dass jede Position ihren jeweils eingegebenen Einstandswert erreicht. Es ist eine hypothetische Vergleichsrechnung, keine Kursprognose. Der Einstandswert sollte den Anschaffungskosten der aktuell gehaltenen Stücke entsprechen. Die Rechner rufen keine aktuellen Kurse ab. Der Top-3-Anteil und der Konzentrationswert beziehen sich nur auf die eingetragenen Positionen; ETF-interne Überschneidungen, Branchen- und Länderexposures werden nicht automatisch durchleuchtet. Rebalancing-Beträge sind mathematische Zielwerte und berücksichtigen keine Steuern, Gebühren oder Kursbewegungen.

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

## Datenschutz und CSV-Sicherheit

- Kein Login, keine Besucher-Konten und keine Nutzerdatenbank.
- Keine externen Daten-APIs, Kursfeeds, Analyse-/Tracking-Skripte oder automatisierten Provider-Abrufe.
- **CSV-Dateien werden nicht hochgeladen.** Die ausgewählte Datei wird mit der Browser-File-API ausschließlich im geöffneten Browser-Tab gelesen und verarbeitet. Der Code enthält keinen Datei-Upload, keinen `fetch`-Aufruf und keinen externen CSV-Dienst.
- Der CSV-Import funktioniert ohne externe JavaScript-CDNs oder Bibliotheken. Die Spaltenzuordnung und Vorschau erfolgen lokal. Das Einlesen wird asynchron in Arbeitsschritten verarbeitet und zeigt einen Fortschrittsbalken; dadurch bleibt die Oberfläche während größerer Dateien eher bedienbar.
- Beim Depotbestands-Import werden nur die ausgewählten Positionswerte in die Portfolio-Tabelle übernommen. Beim Transaktionsimport werden nach der Auswertung ausschließlich aggregierte Kennzahlen je ISIN/Wertpapier (Kauf-/Verkaufsvolumen und Ergebnisfelder) lokal gespeichert. Einzelne Transaktionszeilen und die Originaldatei werden nicht gespeichert.
- **Nach Bestätigung des Imports** werden die ausgewählten Positionswerte wie manuelle Eingaben lokal im Browser-Profil in `IndexedDB` gespeichert. Kleine Bestände werden zusätzlich in `localStorage` gespiegelt, damit ältere 4.x-Versionen sie weiterhin lesen können. Größere Portfolios liegen nur in IndexedDB. Die Daten werden nicht an GitHub Pages oder einen anderen Server gesendet und nicht zwischen Geräten synchronisiert.
- Für die Spaltenzuordnung liegt der Dateiinhalt bis zum Import oder Abbruch vorübergehend im Arbeitsspeicher des geöffneten Tabs. Danach wird der Importzustand verworfen. Das ist keine Serverübertragung.
- Personen mit Zugriff auf dasselbe Browser-Profil, Browser-Erweiterungen mit weitreichenden Berechtigungen oder Schadsoftware auf dem Gerät können möglicherweise lokale Daten sehen. Der lokale Import schützt nicht vor einem kompromittierten Endgerät oder einem geteilten Browserprofil.
- GitHub Pages ist der öffentliche Host der Website-Dateien. Die Website ist öffentlich; die vom Besucher ausgewählte CSV-Datei wird dadurch nicht öffentlich.
- Der Import akzeptiert CSV-Dateien bis 50 MB und maximal 100.000 Datenzeilen. Die Verarbeitung erfolgt asynchron mit Fortschrittsanzeige. Die Portfolio- und Rebalancing-Tabellen zeigen jeweils 100 Positionen pro Seite; Diagramm-Legenden begrenzen die Detailansicht auf die 20 größten Positionen und fassen den Rest zusammen. Die Browser-Speicherung verwendet IndexedDB für größere Datenbestände. Die tatsächliche Kapazität hängt vom Browser, Gerät und freien Speicher ab; es gibt keine unbegrenzte Garantie. Der Bestandsimport eignet sich für Übersichten mit einer Position pro Zeile. Der neue Transaktionsimport wertet dagegen Kauf- und Verkaufsbuchungen aus und gruppiert sie nach ISIN. Er speichert nur aggregierte Kennzahlen je Wertpapier, nicht die Einzelbuchungen. **Wichtig:** Transaktionsdateien ohne Stückzahl, Ausführungskurs und aktuellen Marktwert können daraus allein keinen aktuellen Bestand, durchschnittlichen Kaufkurs oder unrealisierte Gewinne/Verluste rekonstruieren. Dafür ist zusätzlich ein Depotbestands-Export mit aktuellem Wert und Einstand der noch gehaltenen Stücke erforderlich oder eine manuelle Ergänzung im Portfolio.

## Navigation und Bedienung

Die Startseite zeigt sieben Kacheln. Über das feste Bereichsmenü oben oder die Kacheln wechselst du jeweils in einen einzelnen Sektor. So bleibt die Seite übersichtlich, statt alle Werkzeuge endlos untereinander darzustellen. Die Schriftgrößen von Formularen, Tabellen und Beschreibungen wurden für bessere Lesbarkeit angehoben.

## Projektstruktur

```text
market-pulse-v4.5.0/
├── .github/
│   └── workflows/
│       └── deploy-pages.yml   # Prüft und veröffentlicht die statische Website
├── scripts/
│   ├── smoke-test.cjs         # UI-/Struktur- und Offline-Prüfung
│   ├── test-core.cjs              # Tests der Berechnungsfunktionen
│   ├── test-csv-import.cjs        # Integrationstest des lokalen Bestands-CSV-Imports
│   ├── test-broker-history.cjs    # Tests der Transaktionsauswertung
│   └── test-broker-history-ui.cjs # Test des lokalen Broker-CSV-Imports
├── site/
│   ├── .nojekyll
│   ├── index.html             # Alle sieben Website-Bereiche
│   ├── styles.css
│   ├── core.js                # Berechnungen und CSV-Parser ohne Netzwerkzugriff
│   └── app.js                 # UI, Navigation und lokale Portfolio-Speicherung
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
node scripts/test-csv-import.cjs
node scripts/test-broker-history.cjs
node scripts/test-broker-history-ui.cjs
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
- oder manuell über **Actions → Market Pulse 4.5 - Deploy Finance Toolkit → Run workflow**.

GitHub Pages muss unter **Settings → Pages → Build and deployment → Source** auf **GitHub Actions** stehen. Der Workflow führt vor der Veröffentlichung Syntax- und Funktionstests aus. Es werden keine API-Secrets und keine Schreibrechte für Repository-Inhalte benötigt.

Die vollständige Anleitung zum Löschen und Neuerstellen des GitHub-Repositorys steht in `ANLEITUNG.md`.

## Fachliche Referenzen

- Elliott Wave International – [Corrective Waves](https://www.elliottwave.com/waveopedia/corrective-waves/)
- StockCharts – [Identifying Elliott Wave Patterns](https://chartschool.stockcharts.com/table-of-contents/market-analysis/elliott-wave-analysis-articles/identifying-elliott-wave-patterns)
- FTMO Academy – [Harmonic Patterns](https://academy.ftmo.com/en/courses/technical-analysis-of-financial-markets/chart-patterns-trading/harmonic-patterns)
- Capital.com – [Harmonic Pattern Ratios](https://www.capital.com/en-int/learn/technical-analysis/harmonic-pattern)

Market Pulse ist ein persönliches Analysewerkzeug und keine Anlageberatung. Ergebnisse hängen von den eingegebenen Annahmen und Werten ab.

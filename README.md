# Market Pulse 4.7.0 – Finance & Trading Toolkit

Market Pulse ist eine statische, browserbasierte Toolbox für persönliche Finanzplanung und technische Marktanalyse. Sie bündelt sieben Bereiche: Portfolioanalyse, Vermögensplanung, EUR/USD-Rechner, Makro-Szenarien, Intermarket-Zusammenhänge, Elliott-/Harmonic-Cheat-Sheets und ein Kennzahlen-Lexikon.

**Keine externen Marktdatenfeeds. Keine API-Schlüssel. Kein Login. Die Website selbst verarbeitet standardisierte CSV-Dateien ausschließlich lokal im Browser.** Für Broker-Exporte kann optional vorher ein externer KI-Dienst genutzt werden, um unterschiedliche Brokerformate in das feste Market-Pulse-Format umzuwandeln. Die Originaldatei wird dabei an diesen KI-Anbieter übertragen; der Nutzer muss dessen Datenschutzbedingungen prüfen. Die Rechner und Auswertungen auf der Website verwenden anschließend nur lokale Daten.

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
- Broker-Transaktionsverläufe über ein einheitliches KI-Importformat einlesen: Ein ausführlicher, aber direkt kopierbarer Prompt wandelt unterschiedliche Broker-CSVs in `marketpulse_import_v2.csv` mit festen `TRANSACTION`- und `POSITION`-Datensätzen um. Die KI soll alle Transaktionen erhalten und pro sicher identifizierbarer offener Position einen aktuellen Snapshot liefern. Stückzahlen und FIFO-Einstand leitet Market Pulse selbst aus vollständigen Transaktionsdaten ab, sofern kein aktueller Broker-Snapshot bzw. Einstandswert vorliegt. Aktuelle Kurse dürfen nur aus einem aktuellen Broker-Snapshot oder – falls die KI Websuche hat – einer eindeutig über ISIN zugeordneten Kursquelle stammen. Market Pulse berechnet Bestände, EUR-Marktwerte, aktuelle und Einstandsgewichtungen, unrealisierte Performance sowie das Jahresergebnis selbst.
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
- **Die Website überträgt keine ausgewählten CSV-Dateien.** Sowohl der Depotbestands-Import als auch der Import von `marketpulse_import_v2.csv` werden mit der Browser-File-API ausschließlich lokal im geöffneten Browser verarbeitet.
- **Wichtiger Unterschied beim optionalen KI-Schritt:** Wer eine originale Broker-Datei in einen externen KI-Chat hochlädt, übermittelt sie an den jeweiligen KI-Anbieter. Vorher Namen, Depotnummern, IBANs, Anschriften, Steuer-IDs und andere persönliche Angaben entfernen und die Datenschutzbedingungen des KI-Anbieters prüfen. Market Pulse selbst stellt keine KI-Verbindung her.
- Im Portfolio-Bereich zeigt die Website einen kopierbaren Prompt mit festem Spaltenschema. Der KI-Dienst soll eine Datei `marketpulse_import_v2.csv` mit genau 20 Spalten erzeugen. Sie enthält eine Zeile je Transaktion (`TRANSACTION`) und eine Zeile je aktuell offener Position (`POSITION`). Market Pulse prüft diese Kopfzeile automatisch; eine manuelle Spaltenzuordnung ist für diesen Import nicht nötig. Das vollständige Feldschema steht in `IMPORTFORMAT.md`; eine rein synthetische Beispieldatei liegt unter `marketpulse_import_v2_beispiel.csv`.
- Nach erfolgreichem Import werden nur aggregierte Ergebnisse je Wertpapier lokal in IndexedDB gespeichert. Die standardisierte CSV, die Originaldatei und die einzelnen Buchungszeilen werden nicht dauerhaft gespeichert.
- Die lokal gespeicherten Portfolio- und Analysewerte werden nicht an GitHub Pages oder einen anderen Server gesendet und nicht zwischen Geräten synchronisiert. Personen mit Zugriff auf dasselbe Browser-Profil, Browser-Erweiterungen mit weitreichenden Berechtigungen oder Schadsoftware auf dem Gerät können möglicherweise lokale Daten sehen.
- Der Import akzeptiert CSV-Dateien bis 50 MB und maximal 100.000 Datenzeilen. Die Verarbeitung erfolgt asynchron mit Fortschrittsanzeige. Die tatsächliche Browser-Speicherkapazität hängt vom Gerät und freien Speicher ab; es gibt keine unbegrenzte Garantie.
- Bestände werden aus BUY/SELL/TRANSFER-Transaktionen abgeleitet, sofern Stückzahlen und Historie vollständig sind; aktuelle `POSITION`-Snapshots haben Vorrang. Aktuelle Depotwerte und Gewichtungen sind nur berechenbar, wenn ein aktueller Snapshot Marktwert oder Kurs enthält; Fremdwährungen benötigen einen EUR-Wechselkurs. Die letzte Transaktionsausführung wird nicht als aktueller Kurs missverstanden. Enthält ein Export beispielsweise nur Steuerbuchungen ohne Stückzahlen, kann daraus kein verlässlicher aktueller Bestand ermittelt werden. Die KI muss diese Grenze melden und darf keine Stückzahlen aus Geldbeträgen schätzen.
- Das Jahresergebnis umfasst realisierte Verkäufe (aus ausgewiesenen Broker-Ergebnissen oder nachvollziehbarer FIFO-Berechnung), Dividenden und Zinsen abzüglich Gebühren. Steuern und nicht realisierte Kursveränderungen des laufenden Jahres sind nicht enthalten. Die Auswertung ist keine Steuerabrechnung. Unvollständige oder nicht umrechenbare Werte werden als fehlend gekennzeichnet und nicht geschätzt.
- KI-Ausgaben können fehlerhaft oder unvollständig sein. Prüfe die vom KI-Dienst gemeldete Zeilenzahl und fehlende Daten. Market Pulse prüft das Dateiformat und die Rechenbarkeit, kann aber die Richtigkeit der KI-Übertragung gegenüber der Original-Brokerdatei nicht garantieren.

## Navigation und Bedienung

Die Startseite zeigt sieben Kacheln. Über das feste Bereichsmenü oben oder die Kacheln wechselst du jeweils in einen einzelnen Sektor. So bleibt die Seite übersichtlich, statt alle Werkzeuge endlos untereinander darzustellen. Die Schriftgrößen von Formularen, Tabellen und Beschreibungen wurden für bessere Lesbarkeit angehoben.

## Projektstruktur

```text
market-pulse-v4.7.0/
├── .github/
│   └── workflows/
│       └── deploy-pages.yml   # Prüft und veröffentlicht die statische Website
├── scripts/
│   ├── smoke-test.cjs         # UI-/Struktur- und Offline-Prüfung
│   ├── test-core.cjs              # Tests der Berechnungsfunktionen
│   ├── test-csv-import.cjs        # Integrationstest des lokalen Bestands-CSV-Imports
│   ├── test-broker-history-ui.cjs # Test von KI-Prompt, Datenschutz und lokalem CSV-Import
│   └── test-normalized-broker.cjs  # Test des festen Schemas und der Depotberechnung
├── site/
│   ├── .nojekyll
│   ├── index.html             # Alle sieben Website-Bereiche
│   ├── styles.css
│   ├── core.js                # Berechnungen und CSV-Parser ohne Netzwerkzugriff
│   └── app.js                 # UI, Navigation und lokale Portfolio-Speicherung
├── README.md
├── CHANGELOG.md
├── IMPORTFORMAT.md                 # Exaktes v2-Schema und Berechnungsregeln
├── marketpulse_import_v2_beispiel.csv # Synthetische Beispieldatei
└── ANLEITUNG.md               # GitHub-Reset und Einrichtung von Grund auf
```

## Lokal testen

Node.js wird nur für die optionalen Tests benötigt. Die Website selbst benötigt keine Installation und keine Build-Schritte.

```bash
node --check site/core.js
node --check site/app.js
node scripts/test-core.cjs
node scripts/test-csv-import.cjs
node scripts/test-broker-history-ui.cjs
node scripts/test-normalized-broker.cjs
node scripts/test-example-import.cjs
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
- oder manuell über **Actions → Market Pulse 4.7 - Deploy Finance Toolkit → Run workflow**.

GitHub Pages muss unter **Settings → Pages → Build and deployment → Source** auf **GitHub Actions** stehen. Der Workflow führt vor der Veröffentlichung Syntax- und Funktionstests aus. Es werden keine API-Secrets und keine Schreibrechte für Repository-Inhalte benötigt.

Die vollständige Anleitung zum Löschen und Neuerstellen des GitHub-Repositorys steht in `ANLEITUNG.md`.

## Fachliche Referenzen

- Elliott Wave International – [Corrective Waves](https://www.elliottwave.com/waveopedia/corrective-waves/)
- StockCharts – [Identifying Elliott Wave Patterns](https://chartschool.stockcharts.com/table-of-contents/market-analysis/elliott-wave-analysis-articles/identifying-elliott-wave-patterns)
- FTMO Academy – [Harmonic Patterns](https://academy.ftmo.com/en/courses/technical-analysis-of-financial-markets/chart-patterns-trading/harmonic-patterns)
- Capital.com – [Harmonic Pattern Ratios](https://www.capital.com/en-int/learn/technical-analysis/harmonic-pattern)

Market Pulse ist ein persönliches Analysewerkzeug und keine Anlageberatung. Ergebnisse hängen von den eingegebenen Annahmen und Werten ab.

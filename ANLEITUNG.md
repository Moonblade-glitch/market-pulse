# Market Pulse 4.9.0 – Update und Veröffentlichung

Diese Version trennt die sieben Werkzeuge in einzeln aufrufbare Ansichten. Die Startübersicht zeigt sieben Kacheln; die obere Navigation wechselt zwischen den Bereichen. Die bestehenden Berechnungen und die lokale Wunschdepot-Speicherung bleiben erhalten.

**Repository:** `moonblade-glitch/market-pulse`  
**Website:** https://moonblade-glitch.github.io/market-pulse/  
**Paket:** `Market-Pulse-v4.9.0-Manuelles-Wunschdepot.zip`

## Was das Portfolio jetzt ist

Der Portfolio-Bereich ist eine manuelle Vorlage für zukünftige Käufe. Der Nutzer legt Wertpapiere selbst an, trägt den geplanten Anlagebetrag in Euro ein und definiert die Zielgewichtung. Market Pulse berechnet daraus das geplante Depotvolumen, die geplante Verteilung, Konzentrationswerte und Abweichungen zur Zielgewichtung. Es gibt keinen Broker-Abgleich und keine automatisch aktualisierten Kurse.

Die Werte werden ausschließlich im lokalen Browser-Profil gespeichert. Sie werden nicht an GitHub Pages oder einen anderen Server übertragen.

## 1. Lokalen Projektordner sichern

1. Öffne GitHub Desktop und wähle das Repository `market-pulse`.
2. Wähle **Repository → Show in Explorer**.
3. Erstelle eine Sicherheitskopie des gesamten Ordners außerhalb des Repositorys.
4. Prüfe, dass keine offenen Merge-Konflikte angezeigt werden.

## 2. Alte Projektdateien vollständig ersetzen

1. Entpacke `Market-Pulse-v4.9.0-Manuelles-Wunschdepot.zip`.
2. Öffne den inneren Ordner `market-pulse-v4.9.0`.
3. Lösche im bisherigen lokalen Repository-Ordner alle alten Projektdateien und Ordner, **aber behalte den versteckten `.git`-Ordner**.
4. Kopiere anschließend den gesamten Inhalt des neuen Ordners in den lokalen Repository-Ordner.
5. Achte darauf, dass keine alten Import-Skripte, Daten-Dateien oder zusätzlichen Workflows zurückbleiben.

Die Struktur muss anschließend ungefähr so aussehen:

```text
market-pulse/
├── .git/
├── .github/workflows/deploy-pages.yml
├── scripts/
│   ├── smoke-test.cjs
│   └── test-core.cjs
├── site/
│   ├── .nojekyll
│   ├── index.html
│   ├── styles.css
│   ├── core.js
│   └── app.js
├── README.md
├── CHANGELOG.md
└── ANLEITUNG.md
```

## 3. Commit und Push

1. Öffne GitHub Desktop.
2. Unter **Changes** sollten die ersetzten und entfernten Dateien sichtbar sein.
3. Als Summary eintragen: `Restore manual Market Pulse wish portfolio – 4.9.0`.
4. Klicke **Commit to main**.
5. Anschließend **Push origin**.

Der Push startet automatisch den Deployment-Workflow.

## 4. GitHub Pages kontrollieren

Im Repository unter **Settings → Pages** muss als Source **GitHub Actions** eingestellt sein. Der Workflow `Market Pulse 4.9 - Deploy Individual Tools` prüft JavaScript-Syntax, Berechnungsfunktionen und Seitenstruktur und veröffentlicht anschließend den Inhalt von `site/`. Es werden keine API-Secrets und keine Schreibrechte für Repository-Inhalte benötigt.

Unter **Actions** muss der neu gestartete Workflow erfolgreich durchlaufen. Danach die Website öffnen:

https://moonblade-glitch.github.io/market-pulse/

Falls noch die alte Version angezeigt wird, die Seite mit `STRG + F5` neu laden.

## 5. Portfolio kurz testen

1. Öffne den Bereich **Portfolio**.
2. Lies die Erklärung zum Wunschdepot.
3. Lege zum Beispiel `MSCI World ETF` mit einem geplanten Betrag von `700` EUR und einer Zielgewichtung von `70` % an.
4. Lege einen zweiten Baustein mit `300` EUR und `30` % Zielgewichtung an.
5. Prüfe, ob das geplante Depotvolumen 1.000 EUR beträgt und die Zielgewichtungen zusammen 100 % ergeben.
6. Lade die Seite neu und prüfe, ob die manuell eingegebenen Werte erhalten geblieben sind.

## 6. Die sieben Bereiche (jetzt einzeln aufrufbar)

1. **Portfolio:** Manuelles Wunschdepot mit geplanten Beträgen, Zielgewichten, Konzentrationsübersicht und Planabgleich.
2. **Zinseszins:** Startkapital, Sparrate, Rendite, Laufzeit, Inflation und drei Szenarien.
3. **EUR/USD:** Währungseffekt zwischen Kauf- und Verkaufskurs berechnen.
4. **Makro-Simulator:** Modellhafte Wirkungen von Zinsen, Inflation und Wachstum durchspielen.
5. **Intermarket:** Typische Beziehungen zwischen Dollar, Edelmetallen, Renditen, Anleihen und Rohstoffen.
6. **Cheat Sheets:** ABC-Korrekturen und Harmonic Patterns kompakt nachschlagen.
7. **Kennzahlen:** Durchsuchbares Finanz-Lexikon.

## Lokale Speicherung

Der Wunschdepot-Plan wird über den bestehenden Schlüssel `marketPulsePortfolioV4` im `localStorage` gespeichert. Der Schlüssel bleibt absichtlich unverändert, damit vorhandene manuelle Eingaben bei derselben Website-Adresse und im selben Browser-Profil möglichst erhalten bleiben. Die vorhandenen Beträge werden ab dieser Version als **geplante Anlagebeträge** interpretiert. Prüfe sie nach dem Update und passe sie bei Bedarf an.

Die Daten werden nicht zwischen Geräten synchronisiert. Personen mit Zugriff auf dasselbe Browser-Profil können die gespeicherten Angaben möglicherweise sehen. Mit **Zurücksetzen** im Portfolio-Bereich lassen sie sich löschen.

## Lokal testen

Mit installiertem Node.js im Projektordner ausführen:

```bash
node --check site/core.js
node --check site/app.js
node scripts/test-core.cjs
node scripts/smoke-test.cjs
```

Die Website selbst benötigt keine Installation, keinen Build-Schritt, keine externe API und keinen Dateiimport.


## Navigation testen

- Beim ersten Öffnen erscheint die Startübersicht mit sieben Werkzeug-Kacheln.
- Eine Kachel oder ein Eintrag in der oberen Navigation öffnet nur den gewählten Bereich.
- Der Market-Pulse-Schriftzug oben links bringt dich zur Übersicht zurück.
- Browser-Zurück/Vorwärts wechselt zwischen den zuletzt geöffneten Ansichten.

# Market Pulse 4.7.0 – GitHub-Reset und Neueinrichtung

Diese Anleitung setzt das alte Repository vollständig zurück und veröffentlicht Market Pulse 4.7.0 in einem frisch angelegten Repository.

**Vorgesehenes GitHub-Konto:** `moonblade-glitch`  
**Repository-Name:** `market-pulse`  
**Neue Repository-Adresse:** https://github.com/moonblade-glitch/market-pulse  
**GitHub-Pages-Adresse:** https://moonblade-glitch.github.io/market-pulse/  
**Paket:** `Market-Pulse-v4.7.0-Komplettpaket.zip`

Wenn Owner und Repository-Name gleich bleiben, bleibt auch die übliche GitHub-Pages-Projektadresse gleich: `https://<owner>.github.io/<repositoryname>/`. Während du das alte Repository löschst und das neue veröffentlichst, kann die Website vorübergehend nicht erreichbar sein.

## Vor dem Löschen – wichtig

Das Löschen eines GitHub-Repositorys entfernt das Remote-Projekt und dessen Einstellungen. Issues, Pull Requests, Stars, Actions-Geheimnisse, Pages-Konfigurationen und sonstige Repository-Einstellungen werden nicht in das neue Repository übertragen. GitHub weist darauf hin, dass das Löschen grundsätzlich eine gefährliche Aktion ist; manche gelöschten Repositorys können innerhalb von 90 Tagen wiederhergestellt werden, darauf solltest du dich aber nicht verlassen.

1. Lade das bisherige Repository bei Bedarf als ZIP herunter oder sichere den lokalen Ordner separat.
2. Bewahre das neue `Market-Pulse-v4.7.0-Komplettpaket.zip` an einem Ort außerhalb des alten Projektordners auf.
3. Stelle sicher, dass du im richtigen GitHub-Konto angemeldet bist (`moonblade-glitch`).

## 1. Altes Repository löschen

1. Öffne https://github.com/moonblade-glitch/market-pulse.
2. Klicke auf **Settings**.
3. Bleibe im Bereich **General** und scrolle ganz nach unten zu **Danger Zone**.
4. Klicke auf **Delete this repository**.
5. Bestätige die angezeigten Warnungen.
6. Gib zur Sicherheitsprüfung exakt `moonblade-glitch/market-pulse` ein und bestätige das Löschen.

Lösche nicht dein gesamtes GitHub-Konto und nicht ein anderes Repository. Nur `moonblade-glitch/market-pulse` soll entfernt werden.

## 2. Neues Repository erstellen

1. Öffne https://github.com/new.
2. Bei **Owner** `moonblade-glitch` auswählen.
3. Als **Repository name** exakt `market-pulse` eintragen.
4. Bei **Description** diesen Text einfügen:

   `Interactive Finance & Trading Toolkit – Portfolio Allocation, Compound Interest, EUR/USD Calculator, Macro Scenarios, Intermarket Relationships, Elliott Wave & Harmonic Pattern Cheat Sheets, and a Financial Metrics Glossary. Static, client-side and API-free.`

5. **Public** auswählen. Das ist für die kostenlose GitHub-Pages-Veröffentlichung mit einem Free-Konto der passende Weg.
6. **Add a README file** aktivieren. Die README wird gleich mit der Paketversion ersetzt.
7. **Add .gitignore** auf `None` lassen.
8. **Choose a license** auf `No license` lassen.
9. Auf **Create repository** klicken.

Der Repository-Name ist wichtig: Nur mit demselben Owner `moonblade-glitch` und demselben Projektnamen `market-pulse` ergibt sich wieder die bisherige Projektseiten-Adresse.

## 3. Neues Repository mit GitHub Desktop klonen

1. Öffne GitHub Desktop.
2. Wähle **File → Clone repository…**.
3. Öffne den Tab **GitHub.com**.
4. Wähle das neu erstellte Repository `moonblade-glitch/market-pulse`.
5. Wähle einen lokalen Speicherort, zum Beispiel `Dokumente/GitHub/market-pulse`.
6. Klicke auf **Clone**.

Wichtig: Dieser Ordner ist jetzt mit dem neuen Remote-Repository verbunden. Verwende nicht den alten lokalen Ordner und kopiere keinesfalls den alten versteckten `.git`-Ordner hinein.

## 4. Paket entpacken und Projektdateien kopieren

1. Entpacke `Market-Pulse-v4.7.0-Komplettpaket.zip`.
2. Öffne den inneren Ordner `market-pulse-v4.7.0`.
3. Markiere den gesamten Inhalt dieses Ordners: `.github`, `scripts`, `site`, `README.md`, `CHANGELOG.md`, `IMPORTFORMAT.md`, `marketpulse_import_v2_beispiel.csv` und `ANLEITUNG.md`.
4. Kopiere den Inhalt in den frisch geklonten lokalen Ordner `market-pulse`.
5. Wenn Windows fragt, ob `README.md` ersetzt werden soll, bestätige **Datei im Ziel ersetzen**.
6. Kopiere keinen `.git`-Ordner aus einem anderen Verzeichnis. Das ZIP enthält absichtlich keinen `.git`-Ordner.

Danach sollte die Struktur so aussehen:

```text
market-pulse/
├── .git/                         # von GitHub Desktop erstellt – behalten
├── .github/
│   └── workflows/
│       └── deploy-pages.yml
├── scripts/
│   ├── smoke-test.cjs
│   ├── test-core.cjs
│   ├── test-csv-import.cjs
│   ├── test-broker-history.cjs
│   └── test-broker-history-ui.cjs
├── site/
│   ├── .nojekyll
│   ├── index.html
│   ├── styles.css
│   ├── core.js
│   └── app.js
├── README.md
├── CHANGELOG.md
├── IMPORTFORMAT.md
├── marketpulse_import_v2_beispiel.csv
└── ANLEITUNG.md
```

Es dürfen keine alten Dateien wie `update-data.mjs`, alte Daten-JSONs, CNN-/AAII-/VIX-Feeds oder frühere Refresh-Workflows übrig bleiben. Das neue Paket ist ein eigenständiges, statisches Toolkit.

## 5. Änderungen committen und pushen

1. Zurück zu GitHub Desktop wechseln.
2. Unter **Changes** sollten die neuen Projektdateien angezeigt werden.
3. Als Summary eintragen: `Launch Market Pulse 4.7.0 Finance Toolkit`.
4. Auf **Commit to main** klicken.
5. Danach **Push origin** anklicken.

Der Push auf `main` startet automatisch den neuen Deployment-Workflow.

## 6. GitHub Pages richtig einstellen

1. Das neue Repository auf GitHub öffnen.
2. **Settings → Pages** öffnen.
3. Unter **Build and deployment** bei **Source** die Option **GitHub Actions** auswählen.
4. Es muss kein Branch und kein `/docs`-Ordner ausgewählt werden. Das Workflow-File veröffentlicht direkt den Ordner `site`.
5. Unter **Actions** den Workflow **Market Pulse 4.7 - Deploy Finance Toolkit** öffnen.
6. Den durch den Push gestarteten Lauf prüfen. Falls noch kein Lauf gestartet wurde, **Run workflow** auf Branch `main` auswählen.
7. Beide Jobs müssen erfolgreich sein: `build-and-upload` und `deploy`.

Der Workflow prüft die JavaScript-Syntax, die Rechenfunktionen und die Seitenstruktur, bevor er veröffentlicht. Für diesen Workflow brauchst du keine API-Secrets und keine `contents: write`-Berechtigung. Die notwendigen Pages- und OIDC-Berechtigungen sind bereits im Workflow definiert.

## 7. About-Bereich und Topics setzen

Auf der Repository-Startseite rechts im Bereich **About** über das Zahnrad bearbeiten.

**Description:**

`Interactive Finance & Trading Toolkit – Portfolio Allocation, Compound Interest, EUR/USD Calculator, Macro Scenarios, Intermarket Relationships, Elliott Wave & Harmonic Pattern Cheat Sheets, and a Financial Metrics Glossary. Static, client-side and API-free.`

**Topics:**

`personal-finance`, `portfolio-analysis`, `investment-tools`, `compound-interest`, `currency-converter`, `financial-calculator`, `technical-analysis`, `elliott-wave`, `harmonic-patterns`, `macroeconomics`, `intermarket-analysis`, `trading-tools`, `github-pages`, `javascript`

Die README erklärt anschließend ausführlicher, was das Projekt macht. Im Portfolio-Bereich kannst du den Einstandswert manuell eintragen oder aus einer CSV-Spalte importieren. Der Break-even-Vergleich wird nur angezeigt, wenn für jede Position ein Einstandswert vorhanden ist.

## 8. Website prüfen

Nach erfolgreichem Deployment öffnen:

https://moonblade-glitch.github.io/market-pulse/

Falls noch die alte Version oder eine Fehlerseite erscheint, warte auf den abgeschlossenen Actions-Lauf und lade die Seite anschließend mit `STRG + F5` neu.

Prüfe diese sieben Bereiche:

1. **Portfolio:** Position hinzufügen, aktuellen Marktwert, Einstandswert der noch gehaltenen Stücke und Zielgewichtung eingeben; Ist-Allokation, Einstandssumme, unrealisierte Performance, Break-even-Gewichtung sowie heutige und hypothetische Break-even-Rebalancing-Abweichungen prüfen. Für eine vollständige Break-even-Ansicht müssen alle Einstandswerte erfasst sein.
2. **Zinseszins:** Startkapital, Sparrate, Rendite, Laufzeit und Inflation verändern; Endwert, Einzahlungen, Gewinn und drei Szenariolinien kontrollieren.
3. **EUR/USD:** 1.000 EUR, Kaufkurs 1,15 und Verkaufskurs 1,10 ohne Gebühren testen. Erwartet werden 1.150 USD, rund 1.045,45 EUR Rücktauschwert und rund 45,45 EUR Währungsergebnis.
4. **Makro-Simulator:** Zins-, Inflations- und Wachstumsannahmen verändern.
5. **Intermarket:** typische Beziehungen wie schwächerer Dollar und häufig festere Edelmetalle lesen.
6. **Cheat Sheets:** ABC-Korrekturen, Harmonic-Pattern-Skizze und Fibonacci-Tabelle prüfen.
7. **Kennzahlen:** Suchfeld testen, zum Beispiel mit `ROIC`, `KGV`, `Sharpe` oder `Realzins`.

### CSV-Import und Datenschutz testen

Im Portfolio-Bereich gibt es zwei getrennte CSV-Wege:

**A. Depotbestands-CSV**

Dieser vorhandene Import ist vollständig lokal. Die Datei enthält idealerweise eine Zeile pro aktueller Position mit Positionsname, Marktwert und optionalem Einstandswert. Die Spalten können im Browser zugeordnet und vor Übernahme geprüft werden. Der Import akzeptiert bis zu 50 MB und 100.000 Datenzeilen.

**B. Broker-Transaktionsverlauf über das KI-Standardformat**

1. Exportiere beim Broker den vollständigen Transaktionsverlauf als CSV.
2. Entferne vor dem KI-Upload persönliche Angaben wie Name, Depotnummer, IBAN, Anschrift und Steuer-ID.
3. Öffne einen KI-Dienst, dem du vertraust, hänge die Original-CSV an und klicke in Market Pulse auf **Prompt kopieren**.
4. Füge den Prompt in denselben KI-Chat ein und lasse `marketpulse_import_v2.csv` erstellen. Prüfe, ob die KI alle Zeilen verarbeitet hat und welche Angaben fehlen.
5. Lade die erzeugte Datei herunter und wähle sie in Market Pulse unter **Standardisierte Datei marketpulse_import_v2.csv auswählen** aus. Das Format wird automatisch geprüft; eine Spaltenzuordnung ist nicht nötig.

**Datenschutz:** Der Schritt 3/4 überträgt die Original-Brokerdatei an den externen KI-Anbieter. Das ist keine lokale Browserverarbeitung. Der KI-Anbieter kann die Datei gemäß seinen Bedingungen verarbeiten. Market Pulse selbst lädt die standardisierte Datei dagegen nicht hoch: Sie wird nur im Browser eingelesen. Die Website speichert nach dem Import die aggregierte Depotanalyse lokal; die Original- und Standard-CSV sowie einzelne Transaktionszeilen werden verworfen.

**Was berechnet wird:**
- Offene Stückzahlen werden aus Käufen, Verkäufen und Überträgen abgeleitet. Ein aktueller `POSITION`-Snapshot hat Vorrang, falls vorhanden.
- Aktuelle Marktwerte und Depotgewichtungen werden nur angezeigt, wenn Marktwert oder aktueller Kurs aus dem Snapshot vorliegt. Eine letzte Kauf-/Verkaufsausführung wird nicht als aktueller Kurs verwendet.
- Das Jahresergebnis umfasst realisierte Verkäufe (Broker-Ergebnis oder FIFO-Berechnung, wenn Stückzahlen und Anschaffungskosten vollständig sind), Dividenden und Zinsen abzüglich Gebühren. Steuern und nicht realisierte Kursbewegungen im laufenden Jahr sind nicht enthalten.
- Für Fremdwährungen wird `fx_rate_to_eur` benötigt (EUR je eine Einheit Fremdwährung). Fehlt der Kurs, wird der Wert nicht in die EUR-Gesamtsumme eingerechnet.
- Fehlen Stückzahlen, historische Käufe, aktuelle Snapshot-Werte oder Wechselkurse, zeigt Market Pulse die entsprechende Kennzahl als unvollständig bzw. nicht verfügbar. Eine Steuerübersicht ohne Stückzahlen kann realisierte Ergebnisse liefern, aber nicht automatisch den aktuellen Bestand rekonstruieren. Werte werden nicht erfunden.

**Wichtig:** Die KI kann Brokerzeilen falsch zuordnen oder auslassen. Prüfe Zeilenzahl und Datenqualitätsbericht der KI. Das genaue Spaltenschema und die Feldbedeutungen stehen in `IMPORTFORMAT.md`. Der Market-Pulse-Import validiert das Schema und berechnet die Kennzahlen, kann aber die Übertragung aus der Originaldatei nicht unabhängig verifizieren. Die Auswertung ist keine Steuerabrechnung.

Zum technischen Testen liegt im Ordner `scripts` ein Test für das feste Schema, FIFO-Verkäufe, Bestands-Snapshots, fehlende Wechselkurse und die lokale Speicherung.

## Lokale Portfolio-Speicherung nach dem Reset

Die Portfolio-Positionen liegen ausschließlich lokal im Browser, vorrangig in `IndexedDB` und bei kleinen Portfolios zusätzlich in `localStorage`. Der Speicher-Schlüssel bleibt über diese Version hinweg absichtlich stabil. Wenn du das neue Repository unter demselben Owner und Namen veröffentlichst und dieselbe Website-Adresse verwendest, bleiben die Daten im selben Browser-Profil normalerweise erhalten. Sie werden nicht mit GitHub synchronisiert.

Wenn du auch diese lokalen Portfolioangaben entfernen möchtest, öffne die Website und verwende im Portfolio-Bereich **Zurücksetzen**. Das Löschen des GitHub-Repositorys löscht nicht automatisch den lokalen Browser-Speicher.

## GitHub-Hilfe

- Repository löschen: https://docs.github.com/en/repositories/creating-and-managing-repositories/deleting-a-repository
- Neues Repository erstellen: https://docs.github.com/en/repositories/creating-and-managing-repositories/creating-a-new-repository
- GitHub Pages mit Actions veröffentlichen: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site



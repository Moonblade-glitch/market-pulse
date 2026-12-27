# Market Pulse 5.1 – Finance Toolkit & Investment Lab

## Insider-Aktivität (5.1.0)

Der achte Bereich zeigt SEC-Form-4-Transaktionen mit den Codes **P** (Kauf) und **S** (Verkauf). Die Codes können laut SEC auch private Transaktionen umfassen. Andere Codes, darunter Zuteilungen, Optionsausübungen und Steuerabzüge, werden nicht als Kauf/Verkauf dargestellt. Die Form-4-Übersicht wird werktags per GitHub Actions aus dem EDGAR-Ownership-Feed erstellt und als statische JSON-Datei mit GitHub Pages veröffentlicht. Sie umfasst die zuletzt gelieferten 100 Einreichungen, nicht den gesamten historischen Bestand.

Für EDGAR-Abrufe muss im GitHub-Repository ein Actions-Secret `SEC_USER_AGENT` gesetzt werden. Als Wert ein Dashboard-/Projektkennzeichen plus eine Kontakt-E-Mail eintragen, zum Beispiel `MarketPulseInsiderDashboard/1.0 name@example.com`. Ohne dieses Secret bleibt der Deploy verfügbar, aber der SEC-Datensatz wird nicht aktualisiert.

Ein SEC-Form-4-Bericht wird üblicherweise innerhalb von zwei Geschäftstagen nach der Transaktion eingereicht. Ein gemeldeter Insiderkauf allein ist kein verlässliches Handelssignal. Die Quellmeldung kann pro Transaktion geöffnet werden.

Market Pulse ist eine browserbasierte Toolbox für persönliche Finanzplanung, Marktverständnis und die manuelle Auswertung eigener Anlagestrategien. Alle acht Hauptwerkzeuge bleiben einzeln aufrufbar. Im Portfolio-Bereich gibt es zusätzlich drei Unterbereiche: Wunschdepot, Strategie-Journal und Strategie-Wiki.

## Neu in 5.0.0

- **Wunschdepot:** Manuelle Planung von Wertpapieren, Anlagebeträgen und Zielgewichten bleibt bestehen.
- **Strategie-Journal:** Käufe und Verkäufe selbst erfassen; offene Trades bleiben als offen markiert. Geschlossene Trades werden nach Gebühren ausgewertet.
- **Strategievergleich:** Anzahl der Trades, Gewinnquote, durchschnittliche Rendite, Profit Factor sowie Ergebnis je Strategie und Währung.
- **Strategie-Wiki:** Eigene Einstiegs-, Ausstiegs- und Risikoregeln samt Beobachtungen dokumentieren. Journal-Trades können mit diesen Strategienamen gruppiert werden.
- **JSON-Backup:** Wunschdepot, Trades und Strategie-Wiki exportieren und später wieder importieren.
- **Konten und Cloud-Synchronisierung vorbereitet:** Supabase E-Mail-Registrierung/Anmeldung und persönliche Cloud-Workspaces sind im Frontend integriert. Sie werden erst aktiv, wenn du ein Supabase-Projekt angelegt, `supabase/schema.sql` ausgeführt und `site/config.js` befüllt hast.
- **Sicherheit:** Die Datenbank verwendet Row Level Security (RLS). Ein angemeldeter Nutzer kann nur seinen eigenen Workspace lesen und ändern.

## Die sieben Hauptwerkzeuge

1. Portfolio / Investment Lab
2. Zinseszins und Vermögensplanung
3. EUR/USD-Währungsrechner
4. Makro-Szenario-Simulator
5. Intermarket-Zusammenhänge
6. Elliott-Wave- und Harmonic-Cheat-Sheets
7. Kennzahlen-Lexikon
8. Insider-Aktivität – SEC-Form-4-Käufe und -Verkäufe

## Strategie-Journal: manuelle Kurseingabe

Es werden keine historischen Kurse abgerufen. Ein Nutzer dokumentiert einen Trade selbst:

- Wertpapier und optionaler Ticker
- selbst gewählter Strategiename
- Währung (EUR, USD, GBP oder CHF)
- Kaufdatum, Kaufkurs pro Aktie und Stückzahl
- gesamte Gebühren für Kauf und Verkauf
- optional Verkaufsdatum und Verkaufskurs
- Notiz/Begründung

Wenn Verkaufsdatum und Verkaufskurs leer sind, wird der Trade als **offen** geführt und nicht in die realisierte Performance einbezogen. Für einen geschlossenen Trade müssen beide Angaben vorhanden sein. Ein Trade kann später bearbeitet oder gelöscht werden. Auch Strategien im Wiki lassen sich nachträglich bearbeiten.

Nettoergebnis = (Verkaufskurs − Kaufkurs) × Stückzahl − Gebühren.
Die Rendite wird auf das eingesetzte Kapital einschließlich der halben Gesamtgebühr als Kaufkostenbasis berechnet. Die Gebühren werden damit im Ergebnis insgesamt vollständig abgezogen.

Die Gesamtgewinne werden nach Währung getrennt angezeigt. Rendite und Gewinnquote können währungsübergreifend zusammengefasst werden, weil sie prozentuale Kennzahlen sind. Es wird kein Währungsumrechnungskurs erfunden oder automatisch angenommen.

Das ist ein manuelles Paper-Trading-/Strategie-Journal, kein automatisierter Backtest mit historischen Marktdaten und keine Broker-Performance. Die Aussagekraft hängt von korrekten und konsistenten Einträgen ab. Dividenden, Steuern, Kapitalmaßnahmen und zusätzliche Ein-/Auszahlungen müssen bei Bedarf manuell in der eigenen Auswertung berücksichtigt werden.

## Lokale Speicherung und Konten

Ohne Supabase-Konfiguration werden die Angaben lokal im jeweiligen Browser-Profil gespeichert. Sie werden nicht geräteübergreifend synchronisiert. Mit einem verbundenen Konto werden Wunschdepot, Trades und Strategie-Wiki in `public.user_workspaces` gespeichert. Weitere Rechner-Einstellungen werden in dieser ersten Cloud-Stufe noch nicht synchronisiert.

Jeder Nutzer benötigt ein eigenes Supabase-Auth-Konto. Die Authentifizierung stellt fest, wer angemeldet ist; RLS begrenzt den Zugriff auf dessen Daten. Die Supabase-Publishable-Key ist für die Verwendung im Browser gedacht. **Niemals den `service_role`- oder einen Secret-Key in `site/config.js` eintragen.**

### Supabase erstmalig einrichten

1. Erstelle ein Supabase-Projekt, z. B. `market-pulse`, vorzugsweise in einer EU-Region.
2. Öffne den SQL Editor und führe `supabase/schema.sql` vollständig aus.
3. Unter Project Settings → API kopiere Project URL und Publishable key.
4. Trage beide Werte in `site/config.js` ein:

   ```js
   window.MARKET_PULSE_CONFIG = {
     supabaseUrl: 'https://DEIN-PROJEKT.supabase.co',
     supabasePublishableKey: 'sb_publishable_...'
   };
   ```

5. Unter Authentication → URL Configuration setze die Site URL auf `https://moonblade-glitch.github.io/market-pulse/` und ergänze diese URL als erlaubte Redirect-URL. Für lokale Tests kannst du zusätzlich `http://localhost:8000/` erlauben.
6. E-Mail-Bestätigung eingeschaltet lassen. Vor einem größeren öffentlichen Registrierungsstart sollte ein eigener SMTP-Absender eingerichtet und getestet werden.
7. Committe und pushe die Änderungen; anschließend öffnet der Button **Anmelden** das Registrierungs- und Loginfenster.
8. Erstelle dein eigenes Konto zuerst und teste die E-Mail-Bestätigung. Erst danach weitere Nutzer einladen bzw. Registrierung öffentlich bewerben.

Die Tabelle `profiles` erstellt beim Signup automatisch einen Datensatz mit Rolle `user`. Eine spätere Admin-Rolle kann nur direkt im Supabase SQL Editor vergeben werden; Nutzer können ihre Rolle nicht selbst ändern. Das Rollensystem ist vorbereitet, eine Admin-Oberfläche ist noch nicht Teil dieser Version.

## Sicherheit und Datenschutz

- Die Website ist weiterhin öffentlich erreichbar. Ohne Anmeldung sind Kontodaten nicht in der Cloud verfügbar.
- RLS-Policies begrenzen jede Workspace-Zeile auf `auth.uid() = user_id`.
- Die Tabelle `profiles` erlaubt Nutzern nur das Lesen ihres eigenen Profils und das Ändern des Anzeigenamens. Die Rolle kann der Browser nicht ändern.
- Der lokale Cache wird beim Abmelden aus dem Browser entfernt. Ein Owner-Marker verhindert, dass die lokalen Daten eines früheren Kontos versehentlich in ein anderes Konto übertragen werden.
- Vor dem Livebetrieb sind Datenschutzhinweise, Aufbewahrung/Löschung, E-Mail-Konfiguration und ein eigener Sicherheitstest erforderlich.

## Projektstruktur

```text
market-pulse-v5.0.0/
├── .github/workflows/deploy-pages.yml
├── scripts/
│   ├── smoke-test.cjs
│   └── test-core.cjs
├── site/
│   ├── index.html
│   ├── styles.css
│   ├── core.js
│   ├── app.js
│   ├── auth.js
│   └── config.js
├── supabase/schema.sql
├── README.md
├── CHANGELOG.md
└── ANLEITUNG.md
```

Die Supabase-JavaScript-Bibliothek wird über das offizielle jsDelivr-CDN geladen. Ohne Konfiguration bleibt die Website lokal nutzbar.

## Lokal testen

Node.js wird nur für die Tests benötigt. Die statische Website benötigt keine Installation.

```bash
node --check site/core.js
node --check site/app.js
node --check site/auth.js
node scripts/test-core.cjs
node scripts/smoke-test.cjs
python -m http.server 8000 --directory site
```

Dann `http://localhost:8000` öffnen.

## GitHub Pages Deployment

Das Workflow-File `.github/workflows/deploy-pages.yml` veröffentlicht die Website bei jedem Push nach `main` oder manuell über Actions. Unter Repository Settings → Pages muss als Quelle **GitHub Actions** eingestellt sein. Der Workflow führt Syntax- und Funktionstests aus. Es werden keine Repository-Schreibrechte und keine Kursdaten-API-Secrets benötigt.

Market Pulse ist ein persönliches Analyse- und Dokumentationswerkzeug und keine Anlageberatung. Ergebnisse beruhen auf eigenen Eingaben und Modellannahmen.

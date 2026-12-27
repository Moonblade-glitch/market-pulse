# Changelog – Market Pulse 5.0.0

## 5.1.1 – SEC-Abruf repariert
- Insider-Bereich direkt in die obere Navigation aufgenommen.
- SEC-Form-4-Parser an das tatsächliche EDGAR-URL-Format mit Bindestrichen in der Accession Number angepasst.
- Bei Form 4 wird die originale XML-Datei vor der nicht zuverlässig wohlgeformten XSL-Begleitdatei gewählt.
- Wenn SEC-Einreichungen gelesen wurden, aber keine passenden P/S-Transaktionen enthalten, erklärt das Dashboard diesen Zustand transparent.

## 5.0.0 – Investment Lab und Konto-Grundlage
- Portfolio-Bereich in Wunschdepot, Strategie-Journal und Strategie-Wiki unterteilt.
- Manuelle Trade-Erfassung mit Asset, optionalem Ticker, Strategie, Kaufdatum/-kurs, Stückzahl, Gebühren, Währung und optionalem Verkaufsdatum/-kurs.
- Offene Trades werden separat ausgewiesen und nicht in die realisierte Performance einbezogen.
- Trades können nachträglich bearbeitet oder gelöscht werden.
- Berechnung von Nettoergebnis, Rendite, Haltedauer, Gewinnquote, durchschnittlicher Rendite, Profit Factor und Strategieergebnissen.
- Absolute Ergebnisse werden je Währung getrennt aggregiert; keine implizite EUR/USD-Konvertierung.
- Eigenes editierbares Strategie-Wiki für Markt, Einstiegsregeln, Ausstiegsregeln, Risikoregeln und Beobachtungen.
- JSON-Backup für Wunschdepot, Trades und Wiki ergänzt.
- Supabase Auth mit E-Mail-Registrierung, Login, Passwort-Reset und Logout integriert; Verbindung wird über `site/config.js` konfiguriert.
- Supabase SQL-Schema mit Profilen, Benutzerrollen und privaten Workspaces ergänzt.
- RLS-Policies begrenzen Datenzugriffe auf den angemeldeten Eigentümer.
- Lokaler Workspace-Cache wird beim Logout entfernt; Account-Owner-Marker verhindert versehentliche Übernahme von Daten eines anderen Kontos.

## 4.9.0 – Getrennte Werkzeugbereiche
- Die sieben Werkzeuge werden nicht mehr als lange Seite untereinander angezeigt.
- Startübersicht mit sieben Funktionskacheln; durch Auswahl öffnet sich jeweils nur der gewählte Bereich.
- Die obere Navigation schaltet direkt zwischen den sieben Bereichen um.
- Der Market-Pulse-Schriftzug führt jederzeit zurück zur Startübersicht.
- Die aktuelle Auswahl wird im URL-Hash abgebildet; Zurück/Vorwärts im Browser wechselt die Ansicht mit.
- Bestehende Berechnungslogik, lokaler Wunschdepot-Speicher und alle sieben Werkzeug-Inhalte bleiben erhalten.

## 4.8.0 – Manuelles Wunschdepot
- Portfolio vollständig auf manuelle Wunschdepot-Planung ausgerichtet.
- Erklärung direkt im Portfolio ergänzt: Positionen und geplante Beträge dienen als Vorlage für zukünftige Käufe.
- Tabellen-, Statistik-, Diagramm- und Rebalancing-Texte von Ist-Depot auf geplante Allokation umgestellt.
- Sämtliche CSV-Import-, Broker-Export- und KI-Konvertierungsfunktionen aus dem Produktumfang entfernt.
- Keine Broker-Verknüpfungen und keine externen Marktdatenfeeds.
- Lesbarkeit längerer Erläuterungen in Cheat Sheets und Kennzahlen-Lexikon verbessert.
- Lokalen Portfolio-Speicherschlüssel `marketPulsePortfolioV4` beibehalten, damit vorhandene manuelle Eingaben bei gleicher Website-Adresse erhalten bleiben können.
# 5.1.0 – Insider-Aktivität

- Neuer achter Website-Bereich mit SEC-Form-4-Käufen (P) und -Verkäufen (S), die je nach Meldung auch private Transaktionen umfassen können.
- Anzeige von Insider, Rolle, Ticker, Transaktions- und Meldedatum, Aktienzahl, Preis und geschätztem Transaktionswert.
- Filter für Käufe/Verkäufe, Zeitraum und Suche; Link zur SEC-Originalmeldung.
- Werktäglicher GitHub-Actions-Workflow lädt die zuletzt gelieferten 100 Form-4-Einreichungen und veröffentlicht die erzeugte JSON-Datei mit GitHub Pages.
- Zuteilungen, Optionsausübungen, Steuerabzüge und derivative Transaktionen werden nicht als Käufe/Verkäufe gezählt.


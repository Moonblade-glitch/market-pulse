# Changelog – Market Pulse 4.7.0

## 4.7.0
- KI-Importprompt überarbeitet: erzeugt `marketpulse_import_v2.csv` mit allen Transaktionszeilen und einem aktuellen `POSITION`-Snapshot pro sicher ermittelbarer offener Position.
- Prompt verlangt vollständige Datenübernahme, Stückzahl-/FIFO-Ableitung nur bei vollständiger Historie und aktuelle Kurse nur aus Depot-Snapshot oder eindeutig recherchierter Kursquelle mit Datum/Quelle in `notes`.
- Klare Regeln: keine Stückzahlen aus Geldbeträgen schätzen, keine Währung annehmen, keine letzten Transaktionskurse als aktuelle Kurse ausgeben und fehlende Daten ausdrücklich melden.
- Rückwärtskompatibilität für bereits lokal gespeicherte `marketpulse_import_v1`-Analysen erhalten.
- Depotbericht um aktuelle Gewichtung, Einstandsgewichtung und Rendite je Position ergänzt; unvollständige Einstandsdaten deaktivieren die Einstandsgewichtung für das Gesamtdepot.
- Einfache Vergleichsoptionen ergänzt: Sortierung nach Gewichtung, Marktwert, Gewinn/Verlust, Rendite oder Name sowie Filter nach Gewinn-, Verlust- und bewerteten/unbewerteten Positionen.
- Aktuelle Kursquelle und Hinweise aus dem POSITION-Datensatz werden je Position angezeigt.
- `IMPORTFORMAT.md` und eine synthetische `marketpulse_import_v2_beispiel.csv` ergänzen die feste Importdefinition; ein End-to-End-Test prüft die Beispiel-Datei.
- README, ANLEITUNG, Workflow, Footer und Cache-Busting auf 4.7.0 aktualisiert.


## 4.6.0
- Broker-Transaktionsimport erstmals auf ein einheitliches KI-normalisiertes CSV-Format `marketpulse_import_v1.csv` umgestellt; der Nutzer erhält direkt im Portfolio-Bereich einen kurzen Prompt mit Kopierknopf und drei einfachen Schritten.
- Keine manuelle Spaltenzuordnung mehr für den standardisierten Broker-Import; feste 20-spaltige Kopfzeile wird automatisch validiert.
- Datenschutzhinweis differenziert: Das Hochladen der Original-Brokerdatei in einen externen KI-Dienst überträgt sie an diesen Anbieter; die danach erzeugte Standard-CSV wird von Market Pulse ausschließlich lokal verarbeitet.
- Offene Stückzahlen können aus BUY/SELL/TRANSFER-Transaktionen abgeleitet werden; aktuelle POSITION-Snapshots werden für aktuelle Kurse/Marktwerte bevorzugt.
- Depotwert, EUR-Gewichtung, Einstand und unrealisierte Performance werden nur aus vorhandenen Marktwerten, FX-Kursen und Kostenbasisdaten berechnet; fehlende Werte werden nicht geschätzt.
- Jahresergebnis umfasst realisierte Verkäufe (explizite Broker-P&L-Werte oder FIFO-Berechnung bei ausreichenden Daten), Dividenden und Zinsen abzüglich Gebühren; Steuern und nicht realisierte YTD-Kursbewegungen sind ausdrücklich nicht enthalten.
- Nach dem Import werden nur aggregierte Ergebnisse lokal gespeichert; Original- und standardisierte CSV sowie Einzelzeilen werden verworfen.
- Neuer Test für normalisiertes Schema, FIFO-Realisierung, Snapshot-Bestände, EUR-Umrechnung, fehlende Daten und UI-/Prompt-Kopierfunktion ergänzt.
- README, ANLEITUNG, Workflow, Footer und Cache-Busting auf 4.7.0 aktualisiert.

## 4.5.0
- Separaten lokalen Import für Broker-Transaktionshistorien ergänzt; Spalten für Datum, Transaktionstyp, ISIN, Wertpapiername, Buchungsbetrag, realisiertes Ergebnis und Netto-Buchung werden automatisch erkannt und können manuell zugeordnet werden.
- BUY/KAUF und SELL/VERKAUF werden nach ISIN bzw. Wertpapiername gruppiert; Kauf-/Verkaufsvolumen, Netto-Buchungen und realisierte Gewinne/Verluste werden ausgewertet. Die Betragswährung kann ausgewählt werden, wenn der Export sie nicht als Spalte enthält.
- Kapitalmaßnahmen, Zinsen, Dividenden und Steueroptimierungsbuchungen werden getrennt ausgewiesen; unbekannte Buchungsarten werden nicht fälschlich als Wertpapierkäufe oder -verkäufe interpretiert. Die Währung der importierten Beträge ist auswählbar.
- Nur aggregierte Kennzahlen je Wertpapier werden lokal in IndexedDB gespeichert; Originaldatei, Einzeltransaktionszeilen und ursprünglicher Dateiname werden nach dem Import verworfen. Kein Datei-Upload und keine externen Datenabrufe.
- Klarer Hinweis ergänzt: Ohne Stückzahl, Ausführungskurs und aktuellen Marktwert lassen sich offene Stückzahlen, durchschnittlicher Kaufkurs, aktuelle Positionwerte und unrealisierte Ergebnisse nicht aus jeder Transaktionsliste rekonstruieren.
- Tests mit Käufen, Verkäufen, realisierten Ergebnissen, fehlenden P/L-Feldern, Kapitalmaßnahmen, Zinsen, deutschen Zahlenformaten und Beispiel-CSV ergänzt; zusätzlicher UI-Test prüft Spaltenerkennung, lokale Speicherung und Reportanzeige.
- README, ANLEITUNG, Workflow und Cache-Busting auf 4.5.0 aktualisiert.

## 4.4.0
- CSV-Importgrenze von 5 MB / 500 Zeilen auf 50 MB / 100.000 Datenzeilen erhöht.
- CSV-Parser um asynchrone Verarbeitung in Abschnitten mit Fortschrittsanzeige erweitert, damit größere Dateien die Oberfläche weniger stark blockieren.
- Die CSV-Zuordnung übernimmt alle passenden Datenzeilen; die frühere stille Begrenzung auf 500 importierte Positionen wurde entfernt.
- Portfolio- und Rebalancing-Tabellen zeigen 100 Positionen je Seite statt tausende Eingabe- und Vergleichszeilen gleichzeitig in den DOM zu schreiben.
- Allokationsdiagramm und Legende zeigen die 20 größten Positionen und fassen alle weiteren Positionen zusammen.
- Größere Portfolio-Bestände werden lokal in IndexedDB gespeichert; vorhandene localStorage-Portfolios aus früheren 4.x-Versionen werden bei der ersten Nutzung migriert.
- Kleine Bestände werden zusätzlich mit dem bisherigen localStorage-Schlüssel gespiegelt; bei sehr großen Beständen wird diese Kopie entfernt, um das localStorage-Quota-Limit zu vermeiden.
- Fortschritts- und Speicherhinweise, README und ANLEITUNG aktualisiert.
- Tests für 100.000 CSV-Datenzeilen, asynchrone Fortschrittsmeldungen, das Ende der 500-Positionen-Begrenzung und Tabellen-Paginierung ergänzt.

## 4.3.0
- Portfolio um optionalen Einstandswert pro Position erweitert.
- Gesamt-Einstandssumme sowie unrealisierte Gewinne/Verluste in Euro und Prozent ergänzt; vorhandene 4.2.0-Portfolios werden ohne Datenverlust übernommen und zeigen Einstandswerte zunächst als leer.
- Break-even-Gewichtung wird aus dem Verhältnis des Einstandswerts einer Position zur Summe aller Einstandswerte berechnet.
- Zielportfolio-Vergleich zeigt jetzt gleichzeitig aktuelle Ist-Gewichtung und hypothetische Break-even-Gewichtung.
- Rebalancing-Abweichung und rechnerische Kauf-/Verkaufsbeträge werden sowohl auf Basis des aktuellen Marktwerts als auch auf Basis des vollständigen Einstands-Szenarios angezeigt.
- Der Break-even-Vergleich bleibt deaktiviert, solange bei mindestens einer Position der Einstandswert fehlt oder die Einstandssumme null ist; fehlende Werte werden nicht als 0 interpretiert.
- CSV-Import um optionale Einstandswert-Spalte erweitert, inklusive automatischer Spaltenerkennung und lokaler Vorschau.
- Cheat-Sheet-, Harmonic- und Kennzahlen-Erklärtexte sowie Tabellenhinweise vergrößert und mit höherer Zeilenhöhe lesbarer gemacht.
- Tests um das 3,33%-zu-5%-Break-even-Beispiel, unrealisierten Verlust, Rebalancing bei Break-even, unvollständige Einstandsdaten und CSV-Einstandswertimport erweitert.
- README, ANLEITUNG, Cache-Busting und GitHub-Workflow auf 4.4.0 aktualisiert.

## 4.2.0
- CSV-Import für Bestandsübersichten im Portfolio ergänzt.
- **Deutlicher Datenschutzhinweis direkt vor der Dateiauswahl:** CSV-Dateien werden nicht hochgeladen und ausschließlich lokal im Browser verarbeitet.
- Keine Upload-Endpunkte, externen CSV-Dienste, `fetch`-Aufrufe oder externen Bibliotheken für den CSV-Import.
- Besucher ordnen Positionsname, aktuellen Marktwert und optional Zielgewichtung zu; nur diese ausgewählten Felder werden übernommen.
- CSV-Einschränkungen: maximal 5 MB und 500 Datenzeilen; reine Transaktionslisten sind kein aktueller Depotbestand.
- Bereichs-Menü zum Umschalten zwischen den sieben Sektoren ergänzt; Startseite zeigt eine übersichtliche Modul-Auswahl.
- Lesbarkeit verbessert: größere Grundschrift, deutlichere Navigation, größere Beschriftungen und besser lesbare Tabellen-/Hinweistexte.
- Tests um CSV-Parser, deutsche/US-Zahlenformate, Datenschutz-Hinweis und Upload-Funktionsprüfung ergänzt.
- README und Anleitung um CSV-Datenschutz, Grenzen und die neue Navigation aktualisiert.

## 4.1.0
- Bestätigt: alle sieben gewünschten Bereiche aus der Produktplanung sind bereits in 4.0.0 implementiert.
- Intermarket-Zusammenhänge als eigene siebte Kachel in die Startseiten-Übersicht aufgenommen; Desktop-Layout auf 4+3 Karten angepasst.
- Versionsnummern und Cache-Busting-Parameter auf 4.1.0 aktualisiert.
- README vollständig aktualisiert und um Repository-Description, Topics, Modulumfang, Datenschutz, Grenzen und Projektstruktur ergänzt.
- ANLEITUNG auf einen vollständigen GitHub-Repository-Reset mit anschließendem Neuaufbau umgestellt.
- Lokalen Portfolio-Speicherschlüssel stabil gelassen, damit Browserdaten bei gleicher Website-Adresse nicht unnötig verloren gehen.
- Smoke-Test erweitert: prüft nun, dass alle sieben Module sowohl als Sektionen als auch in der Schnellnavigation vorhanden sind.
- Kein CSV-Upload; keine externen Datenfeeds und keine API-Schlüssel.

## 4.0.0
- Vollständige Umstellung vom Live-Marktdaten-Dashboard auf ein clientseitiges Finance Toolkit.
- Portfolio & Allokation, Zinseszins, EUR/USD, Makro-Simulator, Intermarket, ABC-/Harmonic-Cheat-Sheets und Kennzahlen-Lexikon hinzugefügt.
- Datenabrufe und zeitgesteuerte Provider-Workflows entfernt.

# Changelog – Market Pulse 4.2.0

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

# Market Pulse Importformat v2

Die Datei `marketpulse_import_v2.csv` ist eine einzige CSV-Datei mit zwei Datensatzarten. Sie wird von der Website lokal im Browser eingelesen.

## CSV-Regeln

- UTF-8, Semikolon als Trennzeichen.
- Erste Zeile ist exakt die Kopfzeile unten.
- Dezimalpunkt, keine Tausendertrennzeichen.
- Datum im Format `YYYY-MM-DD` oder ISO-Zeitstempel.
- Werte in der jeweiligen Originalwährung; `currency` ist ein ISO-4217-Code.
- Felder mit Semikolon, Anführungszeichen oder Zeilenumbruch nach CSV-Standard quoten.

## Exakte Kopfzeile (20 Spalten)

```csv
record_type;date;snapshot_date;isin;symbol;name;transaction_type;quantity;price_per_unit;gross_amount;fees;taxes;cash_flow;currency;fx_rate_to_eur;realized_pnl;current_price;market_value;cost_basis_total;notes
```

## Datensatzarten

### `TRANSACTION`

Eine Zeile pro einzelner Brokerbuchung. Nicht zusammenfassen und keine Originalbuchung auslassen.

Erlaubte `transaction_type`-Werte:

`BUY`, `SELL`, `DIVIDEND`, `FEE`, `TAX`, `INTEREST`, `TRANSFER_IN`, `TRANSFER_OUT`, `OTHER`.

- `quantity`: positive Stückzahl; `transaction_type` bestimmt Kauf oder Verkauf.
- `price_per_unit`: Ausführungskurs je Stück in `currency`.
- `gross_amount`: absoluter Bruttobetrag der Buchung in `currency`.
- `fees`, `taxes`: positive Kosten-/Steuerbeträge in `currency`.
- `cash_flow`: Geldeingang positiv, Geldausgang negativ.
- `realized_pnl`: nur ein vom Broker explizit ausgewiesener realisierter Gewinn/Verlust; andernfalls leer lassen. Wenn leer, kann die Website FIFO berechnen, sofern die Stückzahl- und Kostendaten vollständig sind.
- `fx_rate_to_eur`: EUR je eine Einheit `currency`; nicht umgekehrt.

### `POSITION`

Eine Zeile pro aktuell offener Position zum Snapshot-/Kursdatum.

- `snapshot_date`: Datum des Depot-Snapshots bzw. des recherchierten Kurses.
- `quantity`: aktuell gehaltene Stückzahl aus einem aktuellen Broker-Bestandssnapshot. Wenn kein Snapshot vorliegt, leer lassen; Market Pulse leitet die Stückzahl aus vollständigen TRANSACTION-Zeilen ab.
- `current_price`: letzter verlässlicher Kurs in `currency`.
- `market_value`: aktueller Marktwert in `currency`; falls nicht direkt geliefert, nur aus sicherer Stückzahl × aktuellem Kurs berechnen.
- `cost_basis_total`: nur den vom Broker explizit ausgewiesenen Einstandswert der noch gehaltenen Stücke übernehmen. Wenn er fehlt, leer lassen; Market Pulse versucht FIFO aus vollständigen TRANSACTION-Zeilen.
- `notes`: knappe Datenhinweise. Bei recherchierten Kursen Quelle/URL und Kursdatum dokumentieren.

## Regeln gegen erfundene Werte

- Keine Stückzahlen aus Geldbeträgen schätzen.
- Keine Währung aus dem Wohnsitz, Broker-Namen oder Ticker ableiten. Nur übernehmen, wenn sie im Export oder in einem eindeutig dokumentierten Kontokontext steht.
- Letzten Kauf-/Verkaufskurs nicht als aktuellen Kurs verwenden.
- Eine Steuerübersicht ohne Stückzahlen ist keine vollständige Transaktionshistorie und reicht nicht zur sicheren Ermittlung des aktuellen Bestands.
- Kapitalmaßnahmen/Splits nur berücksichtigen, wenn ihre Auswirkung eindeutig ermittelbar ist. Sonst Hinweis in `notes`, aktuelle Stückzahl leer lassen, falls kein aktueller Bestands-Snapshot vorliegt.
- Wenn Daten fehlen, Felder leer lassen und die Lücke im KI-Abschlussbericht nennen.
- KI soll eine echte herunterladbare Datei erstellen, nicht nur eine gekürzte Vorschau oder einen Codeblock.

## Berechnungen in Market Pulse

- Offene Stückzahlen: Transaktionen in Zeitreihenfolge auswerten; ein aktueller `POSITION`-Snapshot hat Vorrang.
- Einstand: `cost_basis_total` aus Snapshot oder FIFO-Lots der noch gehaltenen Stücke.
- Marktwert in EUR: `market_value × fx_rate_to_eur`; bei EUR wird der Betrag direkt übernommen.
- Aktuelle Gewichtung: Marktwert der Position / Summe der bewertbaren Marktwerte.
- Einstandsgewichtung: Einstandswert der Position / Summe der Einstandswerte aller offenen Positionen; wird nur ausgewiesen, wenn jeder offenen Position ein Einstand zugeordnet werden kann.
- Unrealisierter Gewinn/Verlust: Marktwert minus Einstand.
- Jahresergebnis: realisierte Verkaufsergebnisse plus Dividenden und Zinsen minus Gebühren. Steuern und nicht realisierte Kursbewegungen werden separat bzw. nicht in dieser Kennzahl berücksichtigt.

Die Berechnung ist keine Steuerabrechnung. Market Pulse kann das Schema und rechnerische Plausibilität prüfen, aber nicht beweisen, dass eine KI jede Zeile korrekt aus der Originaldatei übertragen hat.

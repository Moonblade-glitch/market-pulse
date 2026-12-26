# Market Pulse 5.0.0 – Update, Supabase und Veröffentlichung

Repository: `moonblade-glitch/market-pulse`  
Website: https://moonblade-glitch.github.io/market-pulse/

## 1. Projekt aktualisieren

1. GitHub Desktop öffnen und das Repository `market-pulse` auswählen.
2. Über **Repository → Show in Explorer** den lokalen Ordner öffnen.
3. Eine vollständige Sicherung des Ordners anlegen.
4. Prüfen, dass kein Merge-Konflikt offen ist.
5. `Market-Pulse-v5.0.0-Komplettpaket.zip` entpacken.
6. Im bisherigen lokalen Projektordner alle alten Projektdateien und Ordner ersetzen, aber den versteckten **`.git`-Ordner unbedingt behalten**.
7. Den vollständigen Inhalt aus `market-pulse-v5.0.0` kopieren. Der Ordner `supabase` und die Datei `site/config.js` müssen mitkopiert werden.
8. In GitHub Desktop prüfen, dass die Änderungen angezeigt werden. Committen und `Push origin` ausführen.
9. Unter Actions kontrollieren, dass `Market Pulse 5.0 - Deploy Investment Lab` erfolgreich durchläuft.
10. Website mit `STRG + F5` neu laden.

## 2. Konten und Datenbank aktivieren

Die Kontooberfläche und der Datenbankzugriff sind vorbereitet, aber ohne Projekt-URL und Publishable key absichtlich noch nicht aktiv.

### Supabase-Projekt

1. Unter https://supabase.com/dashboard ein neues Projekt `market-pulse` anlegen.
2. Eine EU-Region wählen, sofern verfügbar.
3. Nach der Projekterstellung im Supabase Dashboard den **SQL Editor** öffnen.
4. Den vollständigen Inhalt der Datei `supabase/schema.sql` einfügen und ausführen.
5. Unter **Project Settings → API** die **Project URL** und den **Publishable key** kopieren.

### Website konfigurieren

In `site/config.js` die leeren Werte ersetzen:

```js
window.MARKET_PULSE_CONFIG = {
  supabaseUrl: 'https://DEIN-PROJEKT.supabase.co',
  supabasePublishableKey: 'sb_publishable_...'
};
```

Nur den Publishable key verwenden. Niemals einen `service_role`- oder Secret-Key in eine Website-Datei kopieren.

Danach committen und pushen.

### Auth-Redirects einstellen

In Supabase unter **Authentication → URL Configuration**:

- Site URL: `https://moonblade-glitch.github.io/market-pulse/`
- Additional Redirect URL: `https://moonblade-glitch.github.io/market-pulse/`
- Optional lokal: `http://localhost:8000/`

E-Mail-Bestätigung eingeschaltet lassen. Vor einer größeren öffentlichen Registrierung sollte ein eigener SMTP-Absender konfiguriert werden, damit Bestätigungs- und Passwort-Reset-Mails zuverlässig zugestellt werden.

### Erstes Konto und Admin-Rolle

1. Market Pulse öffnen und auf **Anmelden** klicken.
2. Dein eigenes Konto zuerst erstellen.
3. Den Link in der Bestätigungs-E-Mail öffnen.
4. Danach mit dem Konto anmelden und testen, ob Wunschdepot/Trades/Wiki synchronisiert werden.
5. Optional deine Rolle im Supabase SQL Editor auf `admin` setzen. Ersetze die E-Mail-Adresse:

```sql
update public.profiles
set role = 'admin'
where id = (
  select id from auth.users
  where lower(email) = lower('DEINE-EMAIL@BEISPIEL.DE')
);
```

Die Admin-Rolle ist in der Datenbank vorbereitet, aber eine Admin-Benutzeroberfläche und besondere Admin-Funktionen sind noch nicht Bestandteil von 5.0.0. Normale Registrierungen erhalten automatisch die Rolle `user` und können ihre Rolle nicht selbst ändern.

## 3. So funktioniert die Datentrennung

Jeder angemeldete Nutzer hat eine eigene Zeile in `public.user_workspaces`. Die RLS-Policies erlauben Zugriff nur, wenn `user_id` der eigenen `auth.uid()` entspricht. Die Tabellenstruktur speichert:

- `portfolio`: manuelle Wunschdepot-Positionen
- `strategy_trades`: manuelle Kauf-/Verkaufseinträge
- `strategy_wiki`: eigene Strategie-Regeln und Notizen

Nicht angemeldete Besucher verwenden weiterhin lokale Browser-Speicherung. Beim ersten Login können vorhandene lokale Daten in das neue Konto übernommen werden, sofern auf diesem Browser noch kein anderer Konto-Owner gespeichert ist. Beim Logout wird der lokale Workspace-Cache entfernt. So werden nicht versehentlich die Daten des vorherigen Nutzers in ein anderes Konto übertragen.

## 4. Investment Lab testen

1. **Wunschdepot:** Werte und Zielgewichte wie bisher eintragen.
2. **Strategie-Journal:** Wertpapier, Strategie, Kaufkurs, Kaufdatum und Stückzahl erfassen. Für einen geschlossenen Trade zusätzlich Verkaufsdatum und Verkaufskurs angeben.
3. **Offene Trades:** Verkaufsdatum und Verkaufskurs leer lassen. Offene Trades werden nicht in Gewinnquote/Performance einbezogen.
4. **Bearbeiten:** Stift-Schaltfläche in der Trade-Tabelle verwenden, um z. B. einen offenen Trade später zu schließen.
5. **Strategie-Wiki:** Einstiegs-, Ausstiegs- und Risikoregeln dokumentieren. Der Strategiename gruppiert passende Journal-Trades.
6. **Backup:** JSON exportieren, bevor ein Gerät gewechselt oder Daten importiert werden.

## 5. Tests

Im Projektordner ausführen:

```bash
node --check site/core.js
node --check site/app.js
node --check site/auth.js
node scripts/test-core.cjs
node scripts/smoke-test.cjs
```

Die Tests prüfen Berechnungen, lokale Darstellung, Strategieauswertung, Formulare, Auth-Grundlage und RLS-Schema. Sie ersetzen keinen abschließenden Live-Test mit einem angelegten Supabase-Projekt und echten Bestätigungs-E-Mails.

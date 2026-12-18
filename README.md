# My Coach Liveplan

Persönliches Dashboard für Projekte, Training, Ernährung und Einkauf. Aufgaben und Fortschritte liegen im lokalen Speicher des Browserprofils. Bei eingerichteter Synchronisierung gleicht die App den Plan mit einem privaten Supabase-Konto ab. Unter **Daten** lassen sie sich als JSON sichern und wieder importieren. Ein Import ersetzt den aktuellen Stand. Der Tagesplan beginnt automatisch mit dem heutigen Tag.

## Installation

1. Im Repository unter **Settings → Pages** die Quelle **Deploy from a branch** wählen und **main / (root)** speichern.
2. Die HTTPS-Adresse auf Android in Chrome öffnen.
3. Über **App installieren** oder das Chrome-Menü **Zum Startbildschirm hinzufügen → Installieren** wählen.
4. Ein vorhandenes privates Backup unter **Daten → Backup importieren** öffnen.

Website-Daten können beim Löschen des Browserprofils oder der Website-Daten verloren gehen. Backups bleiben die Grundlage für Wiederherstellung und Gerätewechsel. Die App kann dauerhaften Browserspeicher anfragen, dessen Vergabe Chrome entscheidet.

## Updates

Bei Änderungen an App-Dateien die Versionsnummer in `sw.js` erhöhen. Der Browser aktiviert die neue Offline-Version, nachdem alle Fenster der alten Version geschlossen wurden.

## Geräteabgleich einrichten

1. Im eigenen Supabase-Projekt `supabase/lifeplan.sql`, `supabase/lifeplan-realtime.sql` und `supabase/lifeplan-edit-time.sql` in dieser Reihenfolge als Migrationen ausführen.
2. Unter Authentication einen eigenen Benutzer mit E-Mail und Passwort anlegen. Öffentliche Registrierungen für das private Projekt deaktivieren.
3. In `sync.js` die Projekt-URL und den Publishable Key eintragen. In `index.html` die Projektadresse für HTTPS und WebSocket in `connect-src` eintragen.
4. App auf dem Gerät mit dem aktuellen Plan öffnen und unter **Daten → Synchronisierung** anmelden. Am zweiten Gerät dasselbe Konto verwenden.

Der erste vorhandene Plan wird nach der Anmeldung automatisch übernommen. Ein leeres Gerät wartet auf diesen Stand. Während die App geöffnet ist, gleicht sie Änderungen automatisch ab. Offline gespeicherte Änderungen werden beim nächsten Verbindungsaufbau übertragen.

Bei getrennt bearbeiteten Ständen werden unabhängige Änderungen zusammengeführt. Wenn beide Geräte denselben Eintrag unterschiedlich bearbeitet haben, entscheidet der jüngere gespeicherte Stand über den betroffenen Wert. Unter **Daten** lässt sich ein gesicherter Stand herunterladen. Die Datenbank beschränkt den Zugriff auf das jeweils angemeldete Konto.

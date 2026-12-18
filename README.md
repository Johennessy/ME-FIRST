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

1. Im eigenen Supabase-Projekt `supabase/lifeplan.sql` einmalig als Migration ausführen.
2. Unter Authentication einen eigenen Benutzer mit E-Mail und Passwort anlegen. Öffentliche Registrierungen für das private Projekt deaktivieren.
3. In `sync.js` die Projekt-URL und den Publishable Key eintragen. Das Projekt und die Datenbankregeln müssen vor der Veröffentlichung eingerichtet sein.
4. App auf dem Gerät mit dem aktuellen Plan öffnen. Unter **Daten** ein Backup exportieren und danach unter **Synchronisierung** anmelden. Am zweiten Gerät dasselbe Konto verwenden. Falls ein Stand zur Auswahl steht, mit **Cloud-Stand übernehmen** den bereits hochgeladenen Plan laden.

Bei geöffnetem My Coach Liveplan läuft der Abgleich nach Änderungen, beim Wiederverbinden und etwa alle 15 Sekunden. Offline bleiben Änderungen lokal. Bei getrennt bearbeiteten Ständen bittet die App um eine Auswahl und sichert den verworfenen Stand zum Download auf dem Gerät, auf dem die Auswahl getroffen wird. Die Datenbank beschränkt den Zugriff auf das jeweils angemeldete Konto.

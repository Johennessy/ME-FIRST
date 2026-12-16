# ME FIRST

Persönliches Dashboard für Projekte, Training, Ernährung und Einkauf. Die App läuft ohne Server für Nutzerdaten. Aufgaben und Fortschritte liegen im lokalen Speicher des Browserprofils. Unter **Daten** lassen sie sich als JSON sichern und wieder importieren. Ein Import ersetzt den aktuellen Stand. Eine neue Woche beginnt mit leeren Wochen-Checklisten und behält die Projektaufgaben.

## Installation

1. Im Repository unter **Settings → Pages** die Quelle **Deploy from a branch** wählen und **main / (root)** speichern.
2. Die HTTPS-Adresse auf Android in Chrome öffnen und warten, bis die App „Offline verfügbar“ meldet.
3. Über **App installieren** oder das Chrome-Menü **Zum Startbildschirm hinzufügen → Installieren** wählen.
4. Ein vorhandenes privates Backup unter **Daten → Backup importieren** öffnen.

Website-Daten können beim Löschen des Browserprofils oder der Website-Daten verloren gehen. Backups bleiben die Grundlage für Wiederherstellung und Gerätewechsel. Die App kann dauerhaften Browserspeicher anfragen, dessen Vergabe Chrome entscheidet.

## Updates

Bei Änderungen an App-Dateien die Versionsnummer in `sw.js` erhöhen. Der Browser aktiviert die neue Offline-Version, nachdem alle Fenster der alten Version geschlossen wurden.

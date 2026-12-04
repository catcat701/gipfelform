# Gipfelform als iOS-App (optional)

Die Webapp vom Home-Bildschirm kann alles – bis auf eins: **Safari hält das GPS an,
sobald das iPhone gesperrt ist.** Für ganze Skitage in der Jackentasche gibt es
deshalb eine native Hülle (Capacitor). Sie enthält dieselbe App und ergänzt:

- Ski-Aufzeichnung läuft bei **gesperrtem iPhone** weiter (Hintergrund-Standort)
- echte Haptik der Taptic Engine
- Mitteilung zum Pausenende im Training, auch wenn die App im Hintergrund ist

Du brauchst keinen bezahlten Apple-Developer-Account. Die App wird ohne Signatur
gebaut und erst beim Installieren mit deiner **kostenlosen Apple-ID** signiert –
mit **SideStore**.

> Du musst das nicht machen. Ohne iOS-App nutzt du für ganze Tage den GPX-Weg
> (Open GPX Tracker zeichnet auf, Gipfelform importiert abends) oder die
> Live-Aufzeichnung im Taschenmodus.

## 1. App bauen lassen (GitHub)

1. Im Repository auf **Actions → „iOS-App (unsigniert für SideStore)“ → Run workflow**.
2. Nach etwa 10–20 Minuten unten bei **Artifacts** die Datei
   `Gipfelform-iOS-unsigniert` herunterladen und entpacken. Darin liegt die `.ipa`.
3. Die `.ipa` in die **Dateien-App** auf dem iPhone legen (z. B. iCloud Drive).

Der Workflow läuft auf einem Mac-Runner von GitHub. Für öffentliche Repositories
ist das kostenlos; bei privaten Repositories zählen Mac-Minuten zehnfach gegen das
Freikontingent.

## 2. SideStore einrichten (einmalig, mit Computer)

SideStore installiert und erneuert Apps direkt auf dem iPhone. Für die
Ersteinrichtung brauchst du einmal einen Computer (Windows, macOS oder Linux).
Folge der offiziellen Anleitung: <https://docs.sidestore.io>

Wichtig dabei:

- **Entwicklermodus** einschalten: Einstellungen → Datenschutz & Sicherheit →
  Entwicklermodus (nötig für selbst installierte Apps).
- Mit einer kostenlosen Apple-ID laufen installierte Apps **7 Tage** und müssen
  dann in SideStore **erneuert** werden (geht ohne Computer, mit der in der
  Anleitung beschriebenen VPN-App). Es dürfen höchstens **3** solche Apps
  gleichzeitig aktiv sein – SideStore selbst zählt mit.

## 3. Gipfelform installieren

1. In der Dateien-App die `.ipa` antippen und über **Teilen → SideStore** öffnen
   (oder in SideStore unter „My Apps“ auf **+** tippen und die Datei wählen).
2. SideStore signiert und installiert die App. Fertig.

Beim ersten Start einer Ski-Aufzeichnung fragt iOS nach dem Standort: **„Beim
Verwenden der App erlauben“** genügt – die laufende Aufzeichnung geht im
Hintergrund weiter (oben erscheint dann ein blauer Standort-Hinweis).

## Daten von der Webapp übernehmen

Webapp und iOS-App haben **getrennte Speicher**. So ziehst du um:

1. In der Webapp: Einstellungen → Daten und Backup → **Backup erstellen** →
   „In Dateien sichern“.
2. In der iOS-App: Einstellungen → Daten und Backup → **Backup einspielen …**

## Updates

Die Webapp aktualisiert sich selbst. Die iOS-App bekommt Neuerungen nur, wenn du
den Workflow erneut startest und die neue `.ipa` über SideStore installierst
(deine Daten bleiben dabei erhalten).

## Lokal auf einem Mac bauen (optional)

```sh
npm ci
npm run build:native   # Web-Teil der App (dist-native/)
npm run ios:setup      # Xcode-Projekt erzeugen/aktualisieren (Node 24 nötig)
open ios/App/App.xcodeproj
```

Das Xcode-Projekt wird erzeugt und nicht im Repository gespeichert;
`scripts/ios-plist.mjs` trägt Standort im Hintergrund, Kamera-Zugriff,
Hochformat und das App-Icon ein.

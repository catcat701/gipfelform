# Roadmap

## Meilensteine

| | Inhalt | Stand |
|---|---|---|
| M1 | App-Gerüst, Tabs, Heute-Übersicht, Einrichtung, Ziele je Tagestyp, Wasser, Gewicht, Veröffentlichung | ✅ |
| M2 | Workout-Modus, Pausentimer, Gewichtsvorschläge (Double Progression), 1RM, Rekorde, Scheiben- und Aufwärmrechner, Plan-Editor, Verlauf, Körpermaße und Fotos | ✅ |
| M3 | Lebensmittel-Datenbank (BLS 4.0), Suche, Barcode (Open Food Facts), Etikett-Texterkennung, Freitext, eigene Lebensmittel und Rezepte, Favoriten | ✅ |
| M4 | Foto → Lebensmittel-Vorschläge mit CLIP im Browser (einmaliger Download, danach offline), Lernen aus Korrekturen | ✅ |
| M5 | Ski-Kern: OSM- und Höhendaten, Tracking-Engine, Erkennung von Lift/Abfahrt/Pause/Anstehen, Live-Aufzeichnung mit Taschenmodus, GPX-Import, Tests auf echten Linien | ✅ |
| M6 | Offline-Pistenkarte, Wiedergabe, Heatmap, Pisten-Checkliste, Saisonrekorde, Teilen-Bild, Bergwetter (optional) | ✅ |
| M7 | Statistik, adaptiver Kalorienbedarf, Backup/Import (JSON), CSV-Export, Einstellungen, Quellen und Lizenzen | ✅ |
| M8 | Feinschliff: schnellerer Start, Akku, Bedienungshilfen, Design-Prüfung | ✅ |
| M9 | Optionale iOS-App (Capacitor): Hintergrund-GPS, Haptik, Mitteilungen; unsignierte IPA aus GitHub Actions für SideStore | ✅ (Build läuft in CI auf macOS) |

## Bekannte Grenzen

- **Webapp und gesperrtes iPhone:** Safari pausiert das GPS bei gesperrtem
  Bildschirm. Abhilfe: Taschenmodus, GPX-Import oder die iOS-App.
- **Foto-Erkennung** erkennt Gerichte über 92 Klassen; Mengen sind Schätzungen und
  sollten kurz geprüft werden. Ähnliche Gerichte (z. B. Schnitzel/Cordon bleu)
  können verwechselt werden – Korrekturen werden gemerkt.
- **Skidaten** stammen aus OpenStreetMap (Stand im App-Info); Änderungen an Liften
  und Pisten kommen mit `npm run ski-data`.
- **iOS-App** mit kostenloser Apple-ID: alle 7 Tage in SideStore erneuern,
  getrennter Speicher von der Webapp (Umzug per Backup).

## Ideen für später

- **Apple Watch:** Workout-Eingabe am Handgelenk, Skitag ohne iPhone in der Hand.
- **Weitere Skigebiete:** Ein Gebiet ist ein Eintrag in `scripts/build-ski-data.mjs`
  (z. B. Ifen, Walmendingerhorn, Söllereck, Grasgehren).
- **Widgets, Live Activities, Siri, HealthKit:** in der iOS-App möglich, brauchen
  native Erweiterungen.
- **Ski-Auswertung im Web Worker**, damit sehr lange Tage auch auf älteren Geräten
  flüssig bleiben.

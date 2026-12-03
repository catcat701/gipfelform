# Roadmap

## Meilensteine

| | Inhalt | Stand |
|---|---|---|
| M1 | App-Gerüst, Tabs, Heute-Übersicht, Einrichtung, Ziele je Tagestyp, Wasser, Gewicht, Veröffentlichung | ✅ fertig |
| M2 | Workout-Modus: große Eingabefelder, letzte Werte, Pausentimer, Gewichtsvorschläge (Double Progression), 1RM, Rekorde, Scheiben- und Aufwärmrechner, Verlauf | offen |
| M3 | Ernährung: Lebensmittel-Datenbank (deutsch), Suche, Barcode (Open Food Facts), Etikett-Foto (Texterkennung), Freitext („200 g Hähnchen, 150 g Reis“), eigene Rezepte, Favoriten | offen |
| M4 | Foto → Lebensmittel-Vorschläge mit einem Erkennungsmodell im Browser (einmaliger Download, danach offline), Lernen aus Korrekturen | offen |
| M5 | Ski-Kern: Live-Aufzeichnung (Taschenmodus), GPX-Import, Erkennung von Abfahrt/Lift/Pause/Anstehen, Statistiken, Tests mit simulierten Fahrten auf echten OSM-Daten | offen |
| M6 | Offline-Pistenkarte, Replay, Heatmap, Pisten-Checkliste, Saison und Rekorde, Skitag als Bild teilen | offen |
| M7 | Statistiken und Diagramme, adaptiver Kalorienbedarf, Backup/Export (JSON, CSV), Einstellungen, Lizenzen | offen |
| M8 | Feinschliff: Tempo, Akku, Bedienungshilfen, abschließende Design-Prüfung | offen |
| M9 | *Optional:* native Hülle (Capacitor) für Hintergrund-GPS, Vibration und Mitteilungen, gebaut über GitHub Actions, installiert per SideStore mit kostenloser Apple-ID | optional |

## Ideen für später

- **Apple Watch:** Workout-Eingabe am Handgelenk, Skitag ohne iPhone in der Hand.
  Braucht eine native App (Mac mit Xcode oder Cloud-Build).
- **Weitere Skigebiete:** Das Gebietsmodell ist so gebaut, dass neue Gebiete nur
  einen Eintrag und einen OSM-Export brauchen (z. B. Ifen, Walmendingerhorn,
  Söllereck, Grasgehren).
- **Widgets, Live Activities, Siri, HealthKit:** nur mit nativer App möglich. Bei
  einem Wechsel auf ein iPhone mit Apple Intelligence kann Foto → Makros auf
  Apples On-Device-Modell umsteigen.
- **Bergwetter:** frei nutzbare Wetterdaten (z. B. DWD Open Data) statt WeatherKit.
- **Körpermaße und Progress-Fotos** mit Vergleichsansicht (lokal).

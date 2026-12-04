# Gipfelform

Persönliche App für **Training**, **Ernährung** und **Skifahren in Oberstdorf**
(Fellhorn/Kanzelwand und Nebelhorn). Sie läuft offline vom iPhone-Homebildschirm,
braucht kein Konto und keinen Server, hat keine laufenden Kosten und keine
Nutzungslimits. Alles, was „KI“ braucht (Foto-Erkennung, Texterkennung), rechnet
das iPhone selbst.

> **Datenschutz:** Alle Einträge (Körperdaten, Gewicht, Essen, Training, Fotos,
> Skitage) liegen nur auf deinem iPhone, in der Datenbank des Browsers (IndexedDB).
> Dieses Repository enthält nur den App-Code und öffentliche Daten (OSM,
> Höhenmodell, Nährwerttabelle) – nie persönliche Daten.

| Heute | Ernährung | Training | Skitag | Live | Wiedergabe |
|---|---|---|---|---|---|
| ![Heute](docs/screenshots/heute.jpg) | ![Ernährung](docs/screenshots/ernaehrung.jpg) | ![Training](docs/screenshots/training.jpg) | ![Skitag](docs/screenshots/ski-tag.jpg) | ![Live-Aufzeichnung](docs/screenshots/ski-live.jpg) | ![Wiedergabe](docs/screenshots/ski-wiedergabe.jpg) |

*Screenshots der Vorschau mit erfundenen Beispieldaten.*

## Auf das iPhone holen

1. Auf dem iPhone in **Safari** öffnen: <https://catcat701.github.io/gipfelform/>
2. Unten auf **Teilen** tippen → **Zum Home-Bildschirm** → **Hinzufügen**.
3. Gipfelform vom Homebildschirm starten. Ab dann läuft die App auch ohne Internet.

Beim ersten Start fragt die App nach Geschlecht, Alter, Größe, Gewicht, Alltag und
Ziel und rechnet daraus deine Tagesziele aus. Mit „Erst mit Beispieldaten umsehen“
kannst du die App vorher ausprobieren.

- **Updates:** Bei einer neuen Version erscheint oben ein Hinweis – **Neu laden**,
  wenn es passt. Mitten im Training wird nie automatisch neu geladen.
- **Sichern:** Einstellungen → Daten und Backup → **Backup erstellen** und in der
  Dateien-App (z. B. iCloud Drive) ablegen. Löschst du die App vom Homebildschirm,
  sind die Daten sonst weg.
- **Optional als iOS-App** (Ski-Aufzeichnung auch bei gesperrtem iPhone, Haptik,
  Mitteilungen): siehe [docs/ios-app.md](docs/ios-app.md).

## Was die App kann

**Heute** – verbleibende Kalorien als Ring, Makros als Balken, Wasser mit einem
Tipp, nächstes Training, Skisaison, Gewichtstrend und Serien. Ruhe-, Trainings-
und Skitage haben eigene Ziele; der Tag stellt sich selbst um, sobald du trainierst
oder Ski fährst.

**Ernährung**
- Über 7.000 Lebensmittel aus dem Bundeslebensmittelschlüssel (BLS 4.0) mit
  Alltagsnamen und Portionen (Stück, Scheibe, EL, Handvoll …), offline durchsuchbar.
- **Foto → Vorschläge:** ein Bildmodell (CLIP) läuft im iPhone, schlägt Gerichte
  und Mengen vor und lernt aus deinen Korrekturen. Fotos verlassen das Gerät nie.
- **Freitext:** „200 g Hähnchen, 150 g Reis und ein Apfel“ – mit Vorschau zum Ändern.
- **Barcode** (Kamera, ZXing) mit Open Food Facts, Ergebnisse werden gespeichert.
- **Nährwert-Etikett** fotografieren (Texterkennung Deutsch auf dem Gerät).
- Eigene Lebensmittel, Rezepte, Favoriten, „Gestern kopieren“, Mahlzeiten verschieben.
- **Statistik** (7/30/90 Tage), Gewichtstrend und **adaptiver Bedarf**: Aus Essen und
  Gewichtsverlauf errechnet die App, was du wirklich verbrauchst, und schlägt eine
  Korrektur der Ziele vor (nur auf Knopfdruck).

**Training**
- Dein Plan (Push / Pull / Beine / Oberkörper), änderbar mit eigener Übungsauswahl.
- **Workout-Modus:** große Eingabefelder, letzte Werte, Pausentimer mit Ton und
  Vibration, Supersätze, Pausieren, Notizen.
- **Gewichtsvorschläge** (Double Progression), Aufwärm- und Scheibenrechner,
  1RM-Schätzung, Bestwerte mit kleiner Feier, Verlauf je Übung, Kalender,
  Körpermaße und Fortschrittsfotos mit Vergleich.

**Ski**
- **Live-Aufzeichnung** mit großen Zahlen (auch mit Handschuhen), Erkennung von
  Lift, Abfahrt, Pause und Anstehen – mit Lift- und Pistennamen, offline.
  **Taschenmodus:** Bildschirm schwarz, gegen Tippen gesperrt.
- **GPX-Import** (z. B. von „Open GPX Tracker“, der bei gesperrtem iPhone weiter
  aufzeichnet) und GPX-Export.
- **Skitag:** Abfahrten mit Piste und Farbe, Liftfahrten mit Wartezeit, Höhenmeter,
  Höchst- und Durchschnittstempo, steilste Stelle, Zeitverteilung, Höhenprofil,
  Mehrverbrauch fürs Kalorienziel.
- **Offline-Karte** mit Schummerung aus dem Höhenmodell, Spur nach Tempo eingefärbt,
  **Wiedergabe** des Tages, **Heatmap** der Saison, **Pisten-Checkliste**,
  **Saisonrekorde**, meistgefahrene Pisten, Skitag als **Bild teilen**.
- Optional: Bergwetter je Gebiet (Open-Meteo, abschaltbar).

**Daten** – Backup als JSON (auf Wunsch mit Fotos) und Einspielen, CSV-Export für
Numbers/Excel (Ernährung, Gewicht, Training, Skitage), Speicherschutz, Löschen.

## Offline, ohne Kosten, ohne Konto

| Funktion | Läuft auf dem iPhone | Optional online |
|---|---|---|
| Ziele, Training, Statistik, Backup | ✓ | – |
| Lebensmittelsuche (BLS) | ✓ | – |
| Foto-Erkennung (CLIP, ~90 MB) | ✓ nach einmaligem Laden | Modell-Download von Hugging Face |
| Etikett-Texterkennung (Tesseract) | ✓ | – |
| Barcode | ✓ Scannen | Produktdaten von Open Food Facts (gespeichert) |
| Ski-Erkennung, Karte, Höhenmodell | ✓ | – |
| Bergwetter | – | Open-Meteo (abschaltbar, gespeichert) |

Gesendet werden höchstens ein Barcode oder die festen Koordinaten der Skigebiete –
nie Fotos, Standort oder persönliche Daten.

## Wie gerechnet wird

- **Grundumsatz:** Mifflin-St-Jeor. **Erhaltung:** × Alltagsfaktor **ohne Sport**
  (sitzend 1,3 · leicht aktiv 1,45 · mäßig aktiv 1,6 · sehr aktiv 1,8).
- **Ziel-Tempo:** Gewichtsänderung pro Woche × 7.700 kcal/kg ÷ 7.
- **Trainingstag:** + (MET 5 − 1) × kg × Stunden.
- **Skitag:** + Σ (MET − 1) × kg × Stunden je gemessener Phase (Abfahrt 5,3 · Lift
  2,0 · Anstehen 2,0 · Pause 1,5 · Gehen 3,5) abzüglich der Alltagsbewegung.
- **Makros:** Protein fest pro kg (2,0 g/kg beim Abnehmen, sonst 1,8 g/kg), Fett
  25 % der Kalorien, Rest Kohlenhydrate.
- **Gewichtstrend:** exponentiell geglättet (α = 0,1 pro Tag).
- **Adaptiver Bedarf:** Ø gegessen − Trendänderung × 7.700 kcal/kg, aus mindestens
  14 vollständigen Tagen und 6 Wiegungen der letzten 4 Wochen; Vorschlag ±600 kcal.
- **Ski-Erkennung:** GPS aufräumen (ungenaue Punkte, Sprünge) → Kalman-Glättung mit
  RTS → Höhe aus dem Copernicus-Höhenmodell → Liftfahrten über den Fortschritt
  entlang der OSM-Liftlinien (Sektionen einer Bahn zählen einmal, Fahrten über
  Aufzeichnungslücken werden ergänzt) → Abfahrt, Gehen, Pause; Stillstand an der
  Talstation zählt als Anstehen → Piste je Abfahrt. Geprüft mit simulierten Tagen auf
  den echten Lift- und Pistenlinien (Lifte und Abfahrten exakt, Höhenmeter bergab
  und bergauf stimmen auf < 5 % überein).

## Entwicklung

Voraussetzung: Node.js 22 oder neuer (für die iOS-App: Node 24 und ein Mac).

```bash
npm install
npm run dev          # Entwicklungsserver (http://localhost:5173/gipfelform/)
npm test             # 162 Unit-Tests (Vitest)
npm run check        # Typprüfung, Lint, Tests und Build
npm run build        # Produktions-Build nach dist/
npx vite preview --port 4173 &   # gebaute App lokal ansehen
npm run screenshots  # Screenshots in iPhone-14-Größe, hell und dunkel
npm run ski-data     # Skidaten neu aus OSM und Copernicus-DEM bauen
npm run photo-labels # Text-Merkmale der Foto-Klassen neu berechnen
npm run build:native # Web-Teil der iOS-App (siehe docs/ios-app.md)
```

`…/gipfelform/#vorschau` zeigt die App mit Beispieldaten in einer eigenen
Datenbank; `#vorschau-leer` startet wie beim ersten Mal.

Jeder Push auf `main` wird von GitHub Actions geprüft und auf GitHub Pages
veröffentlicht. Der Workflow „iOS-App“ baut auf Wunsch eine unsignierte IPA.

### Aufbau

```
src/
  app/          App-Rahmen: Tabs, Dialoge, Kontext, Fehlerauffang
  core/         Datenbank (Dexie), Backup/CSV, Datum, Formate, Brücke zur iOS-App
  features/
    today/      Heute-Übersicht, Serien, Tagestyp
    nutrition/  Ziele, Lebensmittel-DB, Suche, Freitext, Barcode, Etikett,
                photo/ (CLIP im Web Worker), adaptiver Bedarf
    training/   Plan, Übungen, Workout-Modus, Progression, Verlauf, Körpermaße
    ski/        engine/ (Glättung, Erkennung, GPX, Simulator), live/ (Aufzeichnung),
                map/ (MapLibre, Stil, Höhenkacheln), Skitag, Saison, Teilen-Bild
    stats/      Statistik
    settings/   Einstellungen mit Unterseiten
  native/       Capacitor-Brücke (nur in der iOS-App geladen)
  ui/           Bausteine: Ring, Meter, Kennzahl, Diagramm, Balken, Karten
public/data/    BLS-Auszug, Skidaten (Lifte, Pisten, Grundkarte, Höhenmodell)
scripts/        Datenaufbereitung, Icons, Screenshots, iOS-Projekt
```

### Design

Nach Apples Human Interface Guidelines: Tab-Leiste mit vier Bereichen, große
Titel, Systemschrift mit Dynamic Type (geprüft bis zu den größten Bedienungshilfe-
Größen), Dark Mode, Glas nur auf schwebender Tab-Leiste und Wiedergabe-Leiste.
Jedes Modul hat eine Farbe (Ski blau, Training orange, Ernährung türkis). Die
Tempo-Skala der Karte ist eine geprüfte einfarbige Orange-Skala (Blau heißt auf
Pistenkarten schon „leicht“). Alle Texte erreichen mindestens 4,5:1 Kontrast.

## Quellen und Lizenzen

Daten (Namensnennung auch in der App unter Einstellungen → Quellen und Lizenzen):

- **Bundeslebensmittelschlüssel (BLS) 4.0** – Max Rubner-Institut, CC BY 4.0,
  DOI 10.25826/Data20251217-134202-0 (gekürzter Auszug).
- **OpenStreetMap** – © OpenStreetMap-Mitwirkende, ODbL 1.0 (Pisten, Lifte, Hütten,
  Grundkarte).
- **Copernicus DEM GLO-30** – © DLR e.V. 2010-2014 und © Airbus Defence and Space
  GmbH 2014-2018, bereitgestellt im Rahmen von COPERNICUS durch die Europäische Union
  und die ESA.
- **Open Food Facts** – ODbL 1.0 / DbCL (Produktdaten zu Barcodes, optional).
- **Open-Meteo** – CC BY 4.0 (Wetter, optional).
- **CLIP ViT-B/32** (OpenAI, quantisiert von Xenova) – MIT.
- **Tesseract-Sprachdaten Deutsch** – Apache-2.0.

Software: React (MIT), Ionic Framework und Ionicons (MIT), Dexie.js (Apache-2.0),
Workbox/vite-plugin-pwa (MIT), MapLibre GL JS (BSD-3-Clause), Transformers.js
(Apache-2.0), ONNX Runtime Web (MIT), Tesseract.js (Apache-2.0), zxing-wasm
(MIT/Apache-2.0), Capacitor (MIT), Vite (MIT).

Alle Werte sind Schätzungen und ersetzen keine ärztliche oder
ernährungsfachliche Beratung.

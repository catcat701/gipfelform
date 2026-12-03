# Gipfelform

Persönliche Webapp für **Training**, **Ernährung** und **Skifahren in Oberstdorf**
(Fellhorn/Kanzelwand und Nebelhorn). Sie läuft offline vom iPhone-Homebildschirm,
braucht kein Konto und keinen Server und kostet nichts.

> **Datenschutz:** Alle Einträge (Körperdaten, Gewicht, Essen, Training, Skitage)
> liegen nur auf deinem iPhone, in der Datenbank des Browsers (IndexedDB). Dieses
> Repo enthält nur den App-Code – nie persönliche Daten.

## Auf das iPhone holen

1. Auf dem iPhone in **Safari** öffnen: <https://catcat701.github.io/gipfelform/>
2. Unten auf **Teilen** tippen → **Zum Home-Bildschirm** → **Hinzufügen**.
3. Gipfelform vom Homebildschirm starten. Ab dann läuft die App auch ohne Internet.

Beim ersten Start fragt die App nach Geschlecht, Alter, Größe, Gewicht, Alltag und
Ziel und rechnet daraus deine Tagesziele aus. Alles ist überspringbar, und mit
„Erst mit Beispieldaten umsehen“ kannst du die App vorher ausprobieren.

**Updates:** Wenn eine neue Version da ist, zeigt die App oben einen Hinweis.
Tippe auf **Neu laden**, wenn es gerade passt. Mitten im Training wird nie automatisch neu geladen.

**Sichern:** Webapps auf dem Homebildschirm behalten ihre Daten, auch wenn du Safari
leerst. Löschst du die App vom Homebildschirm, sind die Daten weg. Backup und Export
als Datei kommen mit Meilenstein 7.

## Was die App kann (Stand: Meilenstein 1)

- **Heute:** verbleibende Kalorien als Ring, Protein/Kohlenhydrate/Fett als Balken,
  Wasser mit Ein-Tipp-Eintrag, nächstes Training, Skisaison, Gewichtstrend, Serien.
- **Tagestypen:** Ruhetag, Trainingstag und Skitag haben eigene Ziele. Der Tag wird
  automatisch zum Trainings- oder Skitag, sobald trainiert oder gefahren wird.
- **Ernährung:** Tagesziele je Tagestyp, Mahlzeiten (Mittag, Abend, Snacks), Wasser,
  Gewicht mit geglättetem Trend.
- **Training:** dein Plan (Push / Pull / Beine / Oberkörper) mit allen Übungen,
  Sätzen, Wiederholungsbereichen, Pausen und Wochenvolumen.
- **Ski:** Saisonübersicht, Skitage, Skigebiete.
- **Vorschau:** `…/gipfelform/#vorschau` zeigt die App mit Beispieldaten in einer
  eigenen Datenbank, ohne echte Daten anzufassen.

## Wie gerechnet wird

- **Grundumsatz:** Mifflin-St-Jeor.
- **Erhaltung:** Grundumsatz × Alltagsfaktor **ohne Sport** (sitzend 1,3 · leicht
  aktiv 1,45 · mäßig aktiv 1,6 · sehr aktiv 1,8).
- **Ziel-Tempo:** Gewichtsänderung pro Woche × 7.700 kcal/kg ÷ 7.
- **Trainingstag:** + (MET 5 − 1) × kg × Stunden Training.
- **Skitag:** + Σ (MET − 1) × kg × Stunden je Phase (Abfahrt 5,3 · Lift 2,0 ·
  Anstehen 2,0 · Pause 1,5 · Gehen 3,5), abzüglich der Alltagsbewegung, die in der
  Zeit ohnehin angefallen wäre.
- **Makros:** Protein fest pro kg (automatisch 2,0 g/kg beim Abnehmen, sonst
  1,8 g/kg), Fett 25 % der Kalorien, der Rest Kohlenhydrate.
- **Gewichtstrend:** exponentiell geglättet (α = 0,1 pro Tag).

## Entwicklung

Voraussetzung: Node.js 22 oder neuer.

```bash
npm install
npm run dev          # Entwicklungsserver (http://localhost:5173/gipfelform/)
npm test             # Unit-Tests (Vitest)
npm run check        # Typprüfung, Lint, Tests und Build
npm run build        # Produktions-Build nach dist/
npx vite preview --port 4173 &   # gebaute App lokal ansehen
npm run screenshots  # Screenshots in iPhone-14-Größe, hell und dunkel
npm run icons        # App-Icons aus scripts/icon.svg erzeugen
```

Jeder Push auf `main` wird von GitHub Actions geprüft (Typen, Lint, Tests, Build)
und auf GitHub Pages veröffentlicht.

### Aufbau

```
src/
  app/          App-Rahmen: Tabs, Kontext, Fehlerauffang
  core/         Datenbank (Dexie), Datum, Zahlenformate, Datenzugriff
  features/
    today/      Heute-Übersicht, Serien, Tagestyp
    nutrition/  Ziele (Berechnung), Ernährungsseite
    body/       Gewichtstrend
    training/   Trainingsplan, Trainingsseiten
    ski/        Skigebiete, Saison
    onboarding/ Einrichtung beim ersten Start
    settings/   Einstellungen
  ui/           Bausteine: Ring, Meter-Liste, Kennzahl, Mini-Verlauf, Karten
  theme/        Design-Tokens (Farben, Schrift), Glas-Tab-Leiste
  dev/          Beispieldaten und Vorschau-Modus
```

### Design

Gestaltet nach Apples Human Interface Guidelines: Tab-Leiste mit vier Bereichen,
große Titel, Systemschrift mit iOS-Textgröße (Dynamic Type), Dark Mode, Glas nur
auf der schwebenden Tab-Leiste. Jedes Modul hat eine Farbe, die nur dieses Modul
bedeutet (Ski blau, Training orange, Ernährung türkis). Die Farben sind auf
Farbsehschwäche geprüft (ΔE ≥ 12,6), und jeder Text hat einen Kontrast von mindestens 4,5:1.

## Lizenzen und Quellen

- React (MIT), Ionic Framework und Ionicons (MIT), Dexie.js (Apache-2.0),
  Workbox (MIT), Vite (MIT).
- Später: Kartendaten © OpenStreetMap-Mitwirkende (ODbL), Produktdaten Open Food
  Facts (ODbL), Nährwertdaten aus frei nutzbaren Datenbanken (Lizenz wird vor dem
  Einbau geprüft und hier genannt).

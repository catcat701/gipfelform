/**
 * Übungsbibliothek: Muskelgruppe, Equipment, kurze Technik-Hinweise und
 * Ersatzübungen („Gerät besetzt"). Eigene Übungen kommen aus der Datenbank dazu.
 */

export type Muscle =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'calves'
  | 'abs';

export type Equipment = 'barbell' | 'dumbbell' | 'cable' | 'machine' | 'bodyweight' | 'ez-bar' | 'smith';

/** Wie das Gewicht gemeint ist: gesamt, pro Hand oder Zusatzgewicht zum Körper. */
export type LoadKind = 'total' | 'perHand' | 'added';

export interface Exercise {
  id: string;
  name: string;
  equipment: Equipment;
  primary: Muscle;
  load: LoadKind;
  /** Zwei bis drei kurze Technik-Hinweise. */
  cues: string[];
  /** Ersatzübungen mit einem Satz, worauf es ankommt. */
  alternatives: { id: string; tip: string }[];
  custom?: boolean;
}

export const MUSCLE_NAMES: Record<Muscle, string> = {
  chest: 'Brust',
  back: 'Rücken',
  shoulders: 'Schultern',
  biceps: 'Bizeps',
  triceps: 'Trizeps',
  quads: 'Beine',
  hamstrings: 'Beine',
  glutes: 'Beine',
  calves: 'Waden',
  abs: 'Bauch',
};

export const EQUIPMENT_NAMES: Record<Equipment, string> = {
  barbell: 'Langhantel',
  dumbbell: 'Kurzhantel',
  cable: 'Kabelzug',
  machine: 'Maschine',
  bodyweight: 'Körpergewicht',
  'ez-bar': 'SZ-Stange',
  smith: 'Multipresse',
};

const ex = (e: Exercise) => e;

export const BUILTIN_EXERCISES: Exercise[] = [
  // ---------- Brust ----------
  ex({ id: 'bench-press', name: 'Bankdrücken (Langhantel)', equipment: 'barbell', primary: 'chest', load: 'total',
    cues: ['Schulterblätter zusammen und nach unten, leichtes Hohlkreuz', 'Stange zur unteren Brust, Ellbogen etwa 45° vom Körper', 'Füße fest am Boden, kontrolliert absenken'],
    alternatives: [
      { id: 'db-bench-press', tip: 'Gleiche Bewegung, etwas leichter wählen – jede Seite arbeitet allein.' },
      { id: 'smith-bench-press', tip: 'Geführte Bahn: Stange über der unteren Brust ausrichten.' },
      { id: 'machine-chest-press', tip: 'Sitz so einstellen, dass die Griffe auf Brusthöhe sind.' },
    ] }),
  ex({ id: 'db-bench-press', name: 'Bankdrücken Kurzhantel', equipment: 'dumbbell', primary: 'chest', load: 'perHand',
    cues: ['Hanteln über der Brust leicht zueinander drehen', 'Tief absenken, bis die Brust dehnt', 'Oben nicht zusammenschlagen'],
    alternatives: [{ id: 'bench-press', tip: 'Gesamtgewicht ≈ 2 × Kurzhantel + 10–20 %.' }, { id: 'machine-chest-press', tip: 'Gut, wenn keine Bank frei ist.' }] }),
  ex({ id: 'smith-bench-press', name: 'Bankdrücken Multipresse', equipment: 'smith', primary: 'chest', load: 'total',
    cues: ['Bank so stellen, dass die Stange die untere Brust trifft', 'Sicherungshaken griffbereit halten'],
    alternatives: [{ id: 'bench-press', tip: 'Freie Stange braucht etwas weniger Gewicht.' }] }),
  ex({ id: 'machine-chest-press', name: 'Brustpresse Maschine', equipment: 'machine', primary: 'chest', load: 'total',
    cues: ['Griffe auf Brusthöhe', 'Schulterblätter am Polster lassen', 'Langsam zurück bis zur Dehnung'],
    alternatives: [{ id: 'db-bench-press', tip: 'Freie Variante mit mehr Bewegungsumfang.' }] }),
  ex({ id: 'incline-db-press', name: 'Schrägbankdrücken Kurzhantel (30°)', equipment: 'dumbbell', primary: 'chest', load: 'perHand',
    cues: ['Bank auf etwa 30°, nicht steiler', 'Hanteln zur oberen Brust absenken', 'Ellbogen leicht unter den Händen'],
    alternatives: [
      { id: 'incline-bench-press', tip: 'Langhantel: Gesamtgewicht ≈ 2 × Kurzhantel + 10 %.' },
      { id: 'incline-machine-press', tip: 'Schräge Brustpresse, gleiche Wiederholungen.' },
      { id: 'smith-incline-press', tip: 'Multipresse mit Schrägbank, Stange zur oberen Brust.' },
    ] }),
  ex({ id: 'incline-bench-press', name: 'Schrägbankdrücken (Langhantel)', equipment: 'barbell', primary: 'chest', load: 'total',
    cues: ['Bank 30°, Schulterblätter fest', 'Stange zur oberen Brust', 'Kontrolliert ablassen, explosiv drücken'],
    alternatives: [
      { id: 'incline-db-press', tip: 'Pro Hand etwa 40–45 % des Langhantelgewichts.' },
      { id: 'smith-incline-press', tip: 'Gleiche Bank, geführte Stange.' },
      { id: 'incline-machine-press', tip: 'Maschine, wenn die Bank belegt ist.' },
    ] }),
  ex({ id: 'smith-incline-press', name: 'Schrägbankdrücken Multipresse', equipment: 'smith', primary: 'chest', load: 'total',
    cues: ['Bank 30°, Stange trifft die obere Brust'],
    alternatives: [{ id: 'incline-bench-press', tip: 'Freie Stange etwas leichter starten.' }] }),
  ex({ id: 'incline-machine-press', name: 'Schräge Brustpresse Maschine', equipment: 'machine', primary: 'chest', load: 'total',
    cues: ['Sitzhöhe: Griffe auf Höhe der oberen Brust'],
    alternatives: [{ id: 'incline-db-press', tip: 'Freie Variante mit mehr Dehnung.' }] }),
  ex({ id: 'cable-fly', name: 'Kabel-Flys', equipment: 'cable', primary: 'chest', load: 'total',
    cues: ['Rollen etwa auf Schulterhöhe', 'Arme leicht gebeugt, Bogen nach vorn-unten', 'Kurz halten, langsam öffnen'],
    alternatives: [
      { id: 'pec-deck', tip: 'Butterfly-Maschine, gleiche Wiederholungen.' },
      { id: 'db-fly', tip: 'Kurzhanteln auf der Flachbank, leichter wählen.' },
    ] }),
  ex({ id: 'pec-deck', name: 'Butterfly Maschine', equipment: 'machine', primary: 'chest', load: 'total',
    cues: ['Griffe auf Schulterhöhe', 'Brust raus, Schultern unten'],
    alternatives: [{ id: 'cable-fly', tip: 'Kabelzug, Rollen auf Schulterhöhe.' }] }),
  ex({ id: 'db-fly', name: 'Fliegende Kurzhantel', equipment: 'dumbbell', primary: 'chest', load: 'perHand',
    cues: ['Leichte Hanteln, Ellbogen leicht gebeugt', 'Nur bis zur deutlichen Dehnung'],
    alternatives: [{ id: 'cable-fly', tip: 'Kabel hält die Spannung oben besser.' }] }),
  ex({ id: 'dips', name: 'Dips', equipment: 'bodyweight', primary: 'chest', load: 'added',
    cues: ['Leicht nach vorn lehnen für die Brust', 'Bis Oberarm etwa parallel zum Boden'],
    alternatives: [{ id: 'machine-chest-press', tip: 'Wenn die Schultern zwicken: Maschine.' }] }),

  // ---------- Schultern ----------
  ex({ id: 'seated-db-press', name: 'Schulterdrücken Kurzhantel, sitzend', equipment: 'dumbbell', primary: 'shoulders', load: 'perHand',
    cues: ['Lehne fast senkrecht', 'Hanteln bis Ohrhöhe absenken', 'Bauch fest, kein Hohlkreuz'],
    alternatives: [
      { id: 'machine-shoulder-press', tip: 'Maschine: Griffe auf Schulterhöhe einstellen.' },
      { id: 'smith-shoulder-press', tip: 'Multipresse, Stange vor dem Gesicht führen.' },
    ] }),
  ex({ id: 'machine-shoulder-press', name: 'Schulterpresse Maschine', equipment: 'machine', primary: 'shoulders', load: 'total',
    cues: ['Griffe starten auf Schulterhöhe', 'Oben nicht ganz durchstrecken'],
    alternatives: [{ id: 'seated-db-press', tip: 'Freie Variante, pro Hand etwas weniger.' }] }),
  ex({ id: 'smith-shoulder-press', name: 'Schulterdrücken Multipresse', equipment: 'smith', primary: 'shoulders', load: 'total',
    cues: ['Bank senkrecht, Stange vor dem Gesicht'],
    alternatives: [{ id: 'seated-db-press', tip: 'Kurzhanteln, pro Hand ~40 %.' }] }),
  ex({ id: 'cable-lateral-raise', name: 'Seitheben am Kabel', equipment: 'cable', primary: 'shoulders', load: 'total',
    cues: ['Rolle ganz unten, Zug vor dem Körper', 'Ellbogen führt, bis Schulterhöhe', 'Langsam ablassen'],
    alternatives: [
      { id: 'db-lateral-raise', tip: 'Kurzhanteln, gleiches Tempo, kein Schwung.' },
      { id: 'machine-lateral-raise', tip: 'Seitheben-Maschine, Drehpunkt auf Schulterhöhe.' },
    ] }),
  ex({ id: 'db-lateral-raise', name: 'Seitheben Kurzhantel', equipment: 'dumbbell', primary: 'shoulders', load: 'perHand',
    cues: ['Leicht nach vorn lehnen', 'Kleiner Finger leicht höher', 'Ohne Schwung bis Schulterhöhe'],
    alternatives: [
      { id: 'cable-lateral-raise', tip: 'Kabel: gleichmäßige Spannung, einarmig.' },
      { id: 'machine-lateral-raise', tip: 'Maschine, gleiche Wiederholungen.' },
    ] }),
  ex({ id: 'machine-lateral-raise', name: 'Seitheben Maschine', equipment: 'machine', primary: 'shoulders', load: 'total',
    cues: ['Schulter auf Höhe der Drehachse'],
    alternatives: [{ id: 'db-lateral-raise', tip: 'Kurzhanteln, leicht wählen.' }] }),
  ex({ id: 'face-pull', name: 'Face Pulls', equipment: 'cable', primary: 'shoulders', load: 'total',
    cues: ['Seil auf Augenhöhe', 'Zum Gesicht ziehen, Hände nach außen drehen', 'Oben kurz halten'],
    alternatives: [
      { id: 'reverse-pec-deck', tip: 'Reverse Butterfly: Griffe auf Schulterhöhe.' },
      { id: 'rear-delt-db-raise', tip: 'Vorgebeugt mit Kurzhanteln, leicht wählen.' },
    ] }),
  ex({ id: 'reverse-pec-deck', name: 'Reverse Butterfly', equipment: 'machine', primary: 'shoulders', load: 'total',
    cues: ['Brust am Polster, Arme fast gestreckt'],
    alternatives: [{ id: 'face-pull', tip: 'Kabel mit Seil auf Augenhöhe.' }] }),
  ex({ id: 'rear-delt-db-raise', name: 'Vorgebeugtes Seitheben', equipment: 'dumbbell', primary: 'shoulders', load: 'perHand',
    cues: ['Oberkörper fast waagrecht', 'Ellbogen leicht gebeugt nach außen'],
    alternatives: [{ id: 'face-pull', tip: 'Kabel, Seil auf Augenhöhe.' }] }),

  // ---------- Trizeps ----------
  ex({ id: 'rope-pushdown', name: 'Trizepsdrücken am Kabel (Seil)', equipment: 'cable', primary: 'triceps', load: 'total',
    cues: ['Ellbogen bleiben am Körper', 'Unten Seil auseinanderziehen', 'Langsam bis 90° zurück'],
    alternatives: [{ id: 'bar-pushdown', tip: 'Gerade Stange, etwas mehr Gewicht möglich.' }, { id: 'ez-french-press', tip: 'SZ-Stange liegend, leicht wählen.' }] }),
  ex({ id: 'bar-pushdown', name: 'Trizepsdrücken (Stange)', equipment: 'cable', primary: 'triceps', load: 'total',
    cues: ['Ellbogen fest an der Seite', 'Unten voll strecken'],
    alternatives: [{ id: 'rope-pushdown', tip: 'Seil, etwas leichter.' }] }),
  ex({ id: 'overhead-cable-extension', name: 'Überkopf-Trizepsstrecken am Kabel', equipment: 'cable', primary: 'triceps', load: 'total',
    cues: ['Rücken zum Zug, Ellbogen neben dem Kopf', 'Tief dehnen, oben strecken'],
    alternatives: [
      { id: 'db-overhead-extension', tip: 'Eine Kurzhantel mit beiden Händen über dem Kopf.' },
      { id: 'ez-french-press', tip: 'Liegend mit SZ-Stange.' },
    ] }),
  ex({ id: 'db-overhead-extension', name: 'Trizepsstrecken Kurzhantel über Kopf', equipment: 'dumbbell', primary: 'triceps', load: 'total',
    cues: ['Sitzend, Hantel mit beiden Händen', 'Ellbogen zeigen nach oben'],
    alternatives: [{ id: 'overhead-cable-extension', tip: 'Kabel, gleiche Dehnung.' }] }),
  ex({ id: 'ez-french-press', name: 'French Press (SZ-Stange)', equipment: 'ez-bar', primary: 'triceps', load: 'total',
    cues: ['Liegend, Stange zur Stirn bzw. dahinter', 'Ellbogen bleiben eng'],
    alternatives: [{ id: 'overhead-cable-extension', tip: 'Kabel über Kopf, schonender für die Ellbogen.' }] }),

  // ---------- Rücken ----------
  ex({ id: 'pull-up', name: 'Klimmzüge', equipment: 'bodyweight', primary: 'back', load: 'added',
    cues: ['Schulterbreit oder etwas weiter greifen', 'Brust zur Stange, Schultern nach unten', 'Ganz ablassen'],
    alternatives: [
      { id: 'wide-pulldown', tip: 'Latzug mit gleichem Griff; Gewicht so wählen, dass 6–10 Wdh. gehen.' },
      { id: 'assisted-pull-up', tip: 'Gegengewicht-Maschine: weniger Gegengewicht = schwerer.' },
    ] }),
  ex({ id: 'assisted-pull-up', name: 'Klimmzüge mit Gegengewicht', equipment: 'machine', primary: 'back', load: 'total',
    cues: ['Eingetragenes Gewicht = Unterstützung (weniger ist schwerer)'],
    alternatives: [{ id: 'wide-pulldown', tip: 'Latzug, gleiche Bewegung.' }] }),
  ex({ id: 'wide-pulldown', name: 'Latzug breit', equipment: 'cable', primary: 'back', load: 'total',
    cues: ['Oberschenkel fest unter dem Polster', 'Zur oberen Brust ziehen, leicht zurücklehnen', 'Oben ganz strecken'],
    alternatives: [
      { id: 'pull-up', tip: 'Klimmzüge, wenn du 6+ schaffst.' },
      { id: 'machine-pulldown', tip: 'Latzug-Maschine mit getrennten Griffen.' },
    ] }),
  ex({ id: 'close-grip-pulldown', name: 'Enger Latzug, neutraler Griff', equipment: 'cable', primary: 'back', load: 'total',
    cues: ['V-Griff, Ellbogen nah am Körper', 'Zur Brust ziehen, Schultern unten'],
    alternatives: [{ id: 'wide-pulldown', tip: 'Breiter Griff, etwas leichter.' }, { id: 'machine-pulldown', tip: 'Maschine mit neutralen Griffen.' }] }),
  ex({ id: 'machine-pulldown', name: 'Latzug Maschine', equipment: 'machine', primary: 'back', load: 'total',
    cues: ['Brust raus, Ellbogen nach unten führen'],
    alternatives: [{ id: 'wide-pulldown', tip: 'Kabel-Latzug, gleiche Bewegung.' }] }),
  ex({ id: 'chest-supported-row', name: 'Brustgestütztes Rudern (T-Bar/Maschine)', equipment: 'machine', primary: 'back', load: 'total',
    cues: ['Brust bleibt am Polster', 'Ellbogen nah am Körper nach hinten', 'Oben kurz halten'],
    alternatives: [
      { id: 'one-arm-db-row', tip: 'Einarmig an der Bank, ruhiger Oberkörper.' },
      { id: 'seated-cable-row', tip: 'Kabelrudern, gleicher Griff.' },
      { id: 'barbell-row', tip: 'Langhantel vorgebeugt, Rücken gerade.' },
    ] }),
  ex({ id: 'seated-cable-row', name: 'Kabelrudern sitzend', equipment: 'cable', primary: 'back', load: 'total',
    cues: ['Oberkörper aufrecht, nicht nach hinten schaukeln', 'Griff zum Bauchnabel ziehen'],
    alternatives: [{ id: 'chest-supported-row', tip: 'Maschine mit Brustpolster.' }, { id: 'one-arm-db-row', tip: 'Einarmig mit Kurzhantel.' }] }),
  ex({ id: 'one-arm-db-row', name: 'Einarmiges Rudern Kurzhantel', equipment: 'dumbbell', primary: 'back', load: 'perHand',
    cues: ['Knie und Hand auf der Bank, Rücken gerade', 'Hantel zur Hüfte ziehen'],
    alternatives: [{ id: 'seated-cable-row', tip: 'Kabelrudern, gleiche Wiederholungen.' }] }),
  ex({ id: 'barbell-row', name: 'Langhantelrudern', equipment: 'barbell', primary: 'back', load: 'total',
    cues: ['Oberkörper ca. 45° vorgebeugt, Rücken gerade', 'Stange zum Bauchnabel'],
    alternatives: [{ id: 'chest-supported-row', tip: 'Schont den unteren Rücken.' }] }),

  // ---------- Bizeps ----------
  ex({ id: 'ez-curl', name: 'SZ-Curls', equipment: 'ez-bar', primary: 'biceps', load: 'total',
    cues: ['Ellbogen bleiben an der Seite', 'Ohne Schwung, langsam ablassen'],
    alternatives: [{ id: 'cable-curl', tip: 'Kabel mit Stange, gleiche Wiederholungen.' }, { id: 'db-curl', tip: 'Kurzhanteln abwechselnd oder gleichzeitig.' }] }),
  ex({ id: 'cable-curl', name: 'Kabel-Curls', equipment: 'cable', primary: 'biceps', load: 'total',
    cues: ['Rolle unten, Ellbogen ruhig'],
    alternatives: [{ id: 'ez-curl', tip: 'SZ-Stange, etwas mehr Gewicht.' }] }),
  ex({ id: 'db-curl', name: 'Kurzhantel-Curls', equipment: 'dumbbell', primary: 'biceps', load: 'perHand',
    cues: ['Handflächen beim Hochkommen nach oben drehen'],
    alternatives: [{ id: 'ez-curl', tip: 'SZ-Stange.' }] }),
  ex({ id: 'hammer-curl', name: 'Hammercurls', equipment: 'dumbbell', primary: 'biceps', load: 'perHand',
    cues: ['Daumen zeigen nach oben', 'Ellbogen bleiben am Körper'],
    alternatives: [{ id: 'rope-hammer-curl', tip: 'Seil am Kabel, neutraler Griff.' }] }),
  ex({ id: 'rope-hammer-curl', name: 'Hammercurls am Kabel (Seil)', equipment: 'cable', primary: 'biceps', load: 'total',
    cues: ['Neutraler Griff, Ellbogen fest'],
    alternatives: [{ id: 'hammer-curl', tip: 'Kurzhanteln.' }] }),
  ex({ id: 'incline-db-curl', name: 'Schrägbank-Curls (Kurzhantel)', equipment: 'dumbbell', primary: 'biceps', load: 'perHand',
    cues: ['Bank 45–60°, Arme hängen hinter dem Körper', 'Voll strecken, ohne Schwung'],
    alternatives: [{ id: 'cable-curl', tip: 'Kabel-Curls, gleiche Wiederholungen.' }, { id: 'db-curl', tip: 'Stehend, gleiches Gewicht.' }] }),

  // ---------- Beine ----------
  ex({ id: 'back-squat', name: 'Kniebeuge (Langhantel)', equipment: 'barbell', primary: 'quads', load: 'total',
    cues: ['Stange auf dem oberen Rücken, Brust stolz', 'Knie in Richtung Zehen, mindestens parallel', 'Ganzer Fuß am Boden'],
    alternatives: [
      { id: 'smith-squat', tip: 'Multipresse: Füße leicht vor die Stange.' },
      { id: 'hack-squat', tip: 'Hackenschmidt-Maschine, gleiche Wiederholungen.' },
      { id: 'leg-press', tip: 'Beinpresse, Gewicht etwa doppelt so hoch.' },
    ] }),
  ex({ id: 'smith-squat', name: 'Kniebeuge Multipresse', equipment: 'smith', primary: 'quads', load: 'total',
    cues: ['Füße etwas vor der Stange', 'Tief und kontrolliert'],
    alternatives: [{ id: 'back-squat', tip: 'Freie Stange.' }] }),
  ex({ id: 'hack-squat', name: 'Hackenschmidt-Kniebeuge', equipment: 'machine', primary: 'quads', load: 'total',
    cues: ['Rücken am Polster, tief runter'],
    alternatives: [{ id: 'leg-press', tip: 'Beinpresse.' }] }),
  ex({ id: 'leg-press', name: 'Beinpresse', equipment: 'machine', primary: 'quads', load: 'total',
    cues: ['Füße schulterbreit mittig', 'So tief, dass das Becken am Polster bleibt', 'Knie nicht durchdrücken'],
    alternatives: [{ id: 'hack-squat', tip: 'Hackenschmidt, etwas weniger Gewicht.' }, { id: 'bulgarian-split-squat', tip: 'Einbeinig mit Kurzhanteln.' }] }),
  ex({ id: 'bulgarian-split-squat', name: 'Bulgarische Kniebeuge', equipment: 'dumbbell', primary: 'quads', load: 'perHand',
    cues: ['Hinterer Fuß auf der Bank', 'Vorderes Knie über dem Fuß'],
    alternatives: [{ id: 'leg-press', tip: 'Beinpresse.' }] }),
  ex({ id: 'romanian-deadlift', name: 'Rumänisches Kreuzheben', equipment: 'barbell', primary: 'hamstrings', load: 'total',
    cues: ['Knie leicht gebeugt, Hüfte nach hinten schieben', 'Stange nah am Bein, Rücken gerade', 'Bis zur Dehnung hinten am Oberschenkel'],
    alternatives: [
      { id: 'db-romanian-deadlift', tip: 'Kurzhanteln, gleiche Bewegung.' },
      { id: 'seated-leg-curl', tip: 'Wenn der Rücken müde ist: Beinbeuger.' },
    ] }),
  ex({ id: 'db-romanian-deadlift', name: 'Rumänisches Kreuzheben Kurzhantel', equipment: 'dumbbell', primary: 'hamstrings', load: 'perHand',
    cues: ['Hanteln vor den Oberschenkeln, Hüfte nach hinten'],
    alternatives: [{ id: 'romanian-deadlift', tip: 'Langhantel.' }] }),
  ex({ id: 'seated-leg-curl', name: 'Beinbeuger sitzend', equipment: 'machine', primary: 'hamstrings', load: 'total',
    cues: ['Knie auf Höhe der Drehachse', 'Voll beugen, langsam zurück'],
    alternatives: [{ id: 'lying-leg-curl', tip: 'Liegende Variante, gleiche Wiederholungen.' }] }),
  ex({ id: 'lying-leg-curl', name: 'Beinbeuger liegend', equipment: 'machine', primary: 'hamstrings', load: 'total',
    cues: ['Hüfte bleibt am Polster'],
    alternatives: [{ id: 'seated-leg-curl', tip: 'Sitzende Variante.' }] }),
  ex({ id: 'leg-extension', name: 'Beinstrecker', equipment: 'machine', primary: 'quads', load: 'total',
    cues: ['Knie auf Höhe der Drehachse', 'Oben kurz halten'],
    alternatives: [{ id: 'leg-press', tip: 'Beinpresse.' }] }),
  ex({ id: 'hip-thrust', name: 'Hip Thrust', equipment: 'barbell', primary: 'glutes', load: 'total',
    cues: ['Schulterblätter auf der Bank', 'Oben Gesäß anspannen, Kinn zur Brust'],
    alternatives: [{ id: 'romanian-deadlift', tip: 'Hüftbeuge mit Langhantel.' }] }),
  ex({ id: 'standing-calf-raise', name: 'Wadenheben stehend', equipment: 'machine', primary: 'calves', load: 'total',
    cues: ['Tief dehnen, oben kurz halten', 'Knie fast gestreckt'],
    alternatives: [
      { id: 'seated-calf-raise', tip: 'Sitzend, etwas leichter.' },
      { id: 'leg-press-calf-raise', tip: 'An der Beinpresse, Fußballen an der Kante.' },
    ] }),
  ex({ id: 'seated-calf-raise', name: 'Wadenheben sitzend', equipment: 'machine', primary: 'calves', load: 'total',
    cues: ['Langsam, voller Bewegungsumfang'],
    alternatives: [{ id: 'standing-calf-raise', tip: 'Stehend.' }] }),
  ex({ id: 'leg-press-calf-raise', name: 'Wadenheben an der Beinpresse', equipment: 'machine', primary: 'calves', load: 'total',
    cues: ['Nur die Fußballen auf der Platte'],
    alternatives: [{ id: 'standing-calf-raise', tip: 'Stehend an der Maschine.' }] }),

  // ---------- Bauch ----------
  ex({ id: 'cable-crunch', name: 'Kabel-Crunches', equipment: 'cable', primary: 'abs', load: 'total',
    cues: ['Kniend, Seil am Kopf', 'Brustbein Richtung Becken einrollen'],
    alternatives: [{ id: 'hanging-leg-raise', tip: 'Hängendes Beinheben.' }, { id: 'ab-wheel', tip: 'Bauchroller, nur so weit wie kontrolliert.' }] }),
  ex({ id: 'hanging-leg-raise', name: 'Hängendes Beinheben', equipment: 'bodyweight', primary: 'abs', load: 'added',
    cues: ['Ohne Schwung', 'Becken am Ende nach oben kippen'],
    alternatives: [{ id: 'cable-crunch', tip: 'Kabel-Crunches.' }, { id: 'ab-wheel', tip: 'Bauchroller.' }] }),
  ex({ id: 'ab-wheel', name: 'Bauchroller', equipment: 'bodyweight', primary: 'abs', load: 'added',
    cues: ['Rücken rund, nicht durchhängen'],
    alternatives: [{ id: 'cable-crunch', tip: 'Kabel-Crunches.' }] }),
];

const BY_ID = new Map(BUILTIN_EXERCISES.map((e) => [e.id, e]));

/** Übung nach ID, inklusive eigener Übungen. */
export function findExercise(id: string, custom: readonly Exercise[] = []): Exercise | undefined {
  return BY_ID.get(id) ?? custom.find((e) => e.id === id);
}

export function getExercise(id: string, custom: readonly Exercise[] = []): Exercise {
  const e = findExercise(id, custom);
  if (!e) throw new Error(`Unbekannte Übung: ${id}`);
  return e;
}

/** Alle Übungen einer Muskelgruppe (für den Plan-Editor). */
export function exercisesFor(muscle: Muscle, custom: readonly Exercise[] = []): Exercise[] {
  return [...BUILTIN_EXERCISES, ...custom].filter((e) => MUSCLE_NAMES[e.primary] === MUSCLE_NAMES[muscle]);
}

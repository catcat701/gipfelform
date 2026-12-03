import { useMemo, useState } from 'react';
import {
  IonButton,
  IonContent,
  IonIcon,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonModal,
  IonReorder,
  IonReorderGroup,
  IonSearchbar,
  IonSegment,
  IonSegmentButton,
  IonSelect,
  IonSelectOption,
  IonToggle,
  useIonAlert,
  type ItemReorderEventDetail,
} from '@ionic/react';
import { addCircleOutline, trashOutline } from 'ionicons/icons';

import { clock } from '../../core/hooks';
import { BUILTIN_EXERCISES, EQUIPMENT_NAMES, MUSCLE_NAMES, getExercise, type Equipment, type Exercise, type LoadKind, type Muscle } from './library';
import { estimatedMinutes, setsOfDay, type PlannedExercise, type TrainingDay } from './plan';
import { resetPlan, saveCustomExercise, savePlan, useCustomExercises, usePlan } from './trainingStore';
import { Page } from '../../ui/Page';
import './training.css';

const REST_OPTIONS = [45, 60, 75, 90, 120, 150, 180, 240];

/** Plan-Editor: Reihenfolge, Übungen, Sätze, Wiederholungen, Pausen, Supersätze. */
export function PlanEditorPage() {
  const plan = usePlan();
  const custom = useCustomExercises();
  const [dayIdx, setDayIdx] = useState(0);
  const [editIdx, setEditIdx] = useState<number | null>(null);
  const [picker, setPicker] = useState<{ mode: 'add' } | { mode: 'swap'; idx: number } | null>(null);
  const [presentAlert] = useIonAlert();
  const day = plan[dayIdx] ?? plan[0]!;

  const updateDay = (next: TrainingDay) => void savePlan(plan.map((d, i) => (i === dayIdx ? next : d)));
  const updateExercise = (idx: number, patch: Partial<PlannedExercise>) =>
    updateDay({ ...day, exercises: day.exercises.map((e, i) => (i === idx ? { ...e, ...patch } : e)) });

  const onReorder = (e: CustomEvent<ItemReorderEventDetail>) => {
    const exercises = e.detail.complete([...day.exercises]) as PlannedExercise[];
    updateDay({ ...day, exercises });
  };

  return (
    <Page title="Plan bearbeiten" backText="Training">
      <IonSegment value={String(dayIdx)} onIonChange={(e) => setDayIdx(Number(e.detail.value))} aria-label="Trainingstag">
        {plan.map((d, i) => (
          <IonSegmentButton key={d.id} value={String(i)}>
            {d.name}
          </IonSegmentButton>
        ))}
      </IonSegment>
      <p className="gf-subtitle">
        {setsOfDay(day)} Sätze · ca. {estimatedMinutes(day)} min · Ziehen am Griff ändert die Reihenfolge
      </p>

      <IonList inset className="gf-list" aria-label={`Übungen ${day.name}`}>
        <IonReorderGroup disabled={false} onIonItemReorder={onReorder}>
          {day.exercises.map((p, i) => {
            const ex = getExercise(p.exerciseId, custom);
            return (
              <IonItem key={`${p.exerciseId}-${i}`} button detail onClick={() => setEditIdx(i)} lines="full">
                <IonLabel className="ion-text-wrap">
                  <h3>{ex.name}</h3>
                  <p>
                    {p.sets} × {p.repsMin}–{p.repsMax} · Pause {clock(p.restSec * 1000)}
                    {p.superset ? ' · Supersatz' : ''}
                  </p>
                </IonLabel>
                <IonReorder slot="end" />
              </IonItem>
            );
          })}
        </IonReorderGroup>
      </IonList>

      <div className="gf-button-row mod-training">
        <button className="gf-button secondary" onClick={() => setPicker({ mode: 'add' })}>
          <IonIcon icon={addCircleOutline} aria-hidden="true" /> Übung hinzufügen
        </button>
      </div>
      <button
        className="gf-link mod-neutral gf-danger"
        onClick={() =>
          void presentAlert({
            header: 'Vorlage wiederherstellen?',
            message: 'Alle Änderungen am Plan gehen verloren. Dein Trainingsverlauf bleibt erhalten.',
            buttons: [
              { text: 'Abbrechen', role: 'cancel' },
              { text: 'Wiederherstellen', role: 'destructive', handler: () => void resetPlan() },
            ],
          })
        }
      >
        Ursprünglichen Plan wiederherstellen
      </button>

      {editIdx !== null && day.exercises[editIdx] && (
        <EditExerciseSheet
          planned={day.exercises[editIdx]!}
          exercise={getExercise(day.exercises[editIdx]!.exerciseId, custom)}
          hasNext={editIdx < day.exercises.length - 1}
          onClose={() => setEditIdx(null)}
          onChange={(patch) => updateExercise(editIdx, patch)}
          onSuperset={(on) => {
            const group = on ? `s${Date.now()}` : undefined;
            const exercises = day.exercises.map((e, i) => {
              if (i !== editIdx && i !== editIdx + 1) return e;
              if (!group) {
                const { superset: _s, ...rest } = e;
                return rest;
              }
              return { ...e, superset: group };
            });
            updateDay({ ...day, exercises });
          }}
          onSwap={() => {
            setPicker({ mode: 'swap', idx: editIdx });
            setEditIdx(null);
          }}
          onRemove={() => {
            updateDay({ ...day, exercises: day.exercises.filter((_, i) => i !== editIdx) });
            setEditIdx(null);
          }}
        />
      )}

      {picker && (
        <ExercisePicker
          custom={custom}
          onClose={() => setPicker(null)}
          onPick={(id) => {
            if (picker.mode === 'add') {
              updateDay({ ...day, exercises: [...day.exercises, { exerciseId: id, sets: 3, repsMin: 8, repsMax: 12, restSec: 90 }] });
            } else {
              updateExercise(picker.idx, { exerciseId: id });
            }
            setPicker(null);
          }}
        />
      )}
    </Page>
  );
}

function EditExerciseSheet({
  planned,
  exercise,
  hasNext,
  onClose,
  onChange,
  onSuperset,
  onSwap,
  onRemove,
}: {
  planned: PlannedExercise;
  exercise: Exercise;
  hasNext: boolean;
  onClose: () => void;
  onChange: (patch: Partial<PlannedExercise>) => void;
  onSuperset: (on: boolean) => void;
  onSwap: () => void;
  onRemove: () => void;
}) {
  return (
    <IonModal isOpen onDidDismiss={onClose} breakpoints={[0, 0.75, 1]} initialBreakpoint={0.75}>
      <IonContent className="gf-sheet">
        <div className="gf-sheet-inner mod-training">
          <h2>{exercise.name}</h2>
          <IonList inset className="gf-form">
            <Stepper label="Sätze" value={planned.sets} min={1} max={8} onChange={(sets) => onChange({ sets })} />
            <Stepper
              label="Wiederholungen ab"
              value={planned.repsMin}
              min={1}
              max={planned.repsMax}
              onChange={(repsMin) => onChange({ repsMin })}
            />
            <Stepper
              label="Wiederholungen bis"
              value={planned.repsMax}
              min={planned.repsMin}
              max={30}
              onChange={(repsMax) => onChange({ repsMax })}
            />
            <IonItem lines="full">
              <IonSelect
                label="Pause"
                interface="action-sheet"
                cancelText="Abbrechen"
                value={planned.restSec}
                onIonChange={(e) => onChange({ restSec: Number(e.detail.value) })}
              >
                {REST_OPTIONS.map((s) => (
                  <IonSelectOption key={s} value={s}>
                    {clock(s * 1000)} min
                  </IonSelectOption>
                ))}
              </IonSelect>
            </IonItem>
            {hasNext && (
              <IonItem lines="none">
                <IonToggle checked={!!planned.superset} onIonChange={(e) => onSuperset(e.detail.checked)}>
                  Supersatz mit der nächsten Übung
                </IonToggle>
              </IonItem>
            )}
          </IonList>
          <div className="gf-sheet-actions">
            <button className="gf-button secondary" onClick={onSwap}>
              Andere Übung wählen
            </button>
            <button className="gf-link mod-neutral gf-danger" onClick={onRemove}>
              <IonIcon icon={trashOutline} aria-hidden="true" /> Aus dem Plan entfernen
            </button>
          </div>
        </div>
      </IonContent>
    </IonModal>
  );
}

function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <IonItem lines="full">
      <IonLabel>{label}</IonLabel>
      <div slot="end" className="gf-stepper" role="group" aria-label={label}>
        <button onClick={() => onChange(Math.max(min, value - 1))} aria-label={`${label} verringern`} disabled={value <= min}>
          −
        </button>
        <span className="gf-num" aria-live="polite">
          {value}
        </span>
        <button onClick={() => onChange(Math.min(max, value + 1))} aria-label={`${label} erhöhen`} disabled={value >= max}>
          +
        </button>
      </div>
    </IonItem>
  );
}

/** Übung aus der Bibliothek wählen oder eine eigene anlegen. */
export function ExercisePicker({ custom, onClose, onPick }: { custom: Exercise[]; onClose: () => void; onPick: (id: string) => void }) {
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const groups = useMemo(() => {
    const all = [...BUILTIN_EXERCISES, ...custom];
    const q = query.trim().toLowerCase();
    const filtered = q ? all.filter((e) => e.name.toLowerCase().includes(q)) : all;
    const map = new Map<string, Exercise[]>();
    for (const e of filtered) {
      const k = MUSCLE_NAMES[e.primary];
      map.set(k, [...(map.get(k) ?? []), e]);
    }
    return [...map.entries()];
  }, [custom, query]);

  return (
    <IonModal isOpen onDidDismiss={onClose} breakpoints={[0, 0.9]} initialBreakpoint={0.9}>
      <IonContent className="gf-sheet">
        <div className="gf-sheet-inner mod-training">
          <h2>Übung wählen</h2>
          <IonSearchbar value={query} onIonInput={(e) => setQuery(String(e.detail.value ?? ''))} placeholder="Übung suchen" />
          {creating ? (
            <CustomExerciseForm
              onCancel={() => setCreating(false)}
              onSave={async (e) => {
                await saveCustomExercise(e);
                onPick(e.id);
              }}
            />
          ) : (
            <button className="gf-button secondary" onClick={() => setCreating(true)}>
              Eigene Übung anlegen
            </button>
          )}
          {groups.map(([muscle, list]) => (
            <section key={muscle}>
              <h3>{muscle}</h3>
              <IonList inset className="gf-form">
                {list.map((e) => (
                  <IonItem key={e.id} button detail={false} lines="full" onClick={() => onPick(e.id)}>
                    <IonLabel>
                      <h3>{e.name}</h3>
                      <p>{EQUIPMENT_NAMES[e.equipment]}</p>
                    </IonLabel>
                  </IonItem>
                ))}
              </IonList>
            </section>
          ))}
        </div>
      </IonContent>
    </IonModal>
  );
}

function CustomExerciseForm({ onCancel, onSave }: { onCancel: () => void; onSave: (e: Exercise) => Promise<void> }) {
  const [name, setName] = useState('');
  const [muscle, setMuscle] = useState<Muscle>('chest');
  const [equipment, setEquipment] = useState<Equipment>('machine');
  const [load, setLoad] = useState<LoadKind>('total');
  const muscles: Muscle[] = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'quads', 'hamstrings', 'glutes', 'calves', 'abs'];
  return (
    <IonList inset className="gf-form">
      <IonItem lines="full">
        <IonInput label="Name" labelPlacement="stacked" value={name} placeholder="z. B. Brustpresse Hammer" onIonInput={(e) => setName(String(e.detail.value ?? ''))} />
      </IonItem>
      <IonItem lines="full">
        <IonSelect label="Muskelgruppe" interface="action-sheet" cancelText="Abbrechen" value={muscle} onIonChange={(e) => setMuscle(e.detail.value as Muscle)}>
          {muscles.map((m) => (
            <IonSelectOption key={m} value={m}>
              {m === 'quads' ? 'Beine (vorne)' : m === 'hamstrings' ? 'Beine (hinten)' : m === 'glutes' ? 'Gesäß' : MUSCLE_NAMES[m]}
            </IonSelectOption>
          ))}
        </IonSelect>
      </IonItem>
      <IonItem lines="full">
        <IonSelect label="Equipment" interface="action-sheet" cancelText="Abbrechen" value={equipment} onIonChange={(e) => setEquipment(e.detail.value as Equipment)}>
          {(Object.keys(EQUIPMENT_NAMES) as Equipment[]).map((k) => (
            <IonSelectOption key={k} value={k}>
              {EQUIPMENT_NAMES[k]}
            </IonSelectOption>
          ))}
        </IonSelect>
      </IonItem>
      <IonItem lines="full">
        <IonSelect label="Gewicht ist" interface="action-sheet" cancelText="Abbrechen" value={load} onIonChange={(e) => setLoad(e.detail.value as LoadKind)}>
          <IonSelectOption value="total">Gesamtgewicht</IonSelectOption>
          <IonSelectOption value="perHand">pro Hand</IonSelectOption>
          <IonSelectOption value="added">Zusatzgewicht</IonSelectOption>
        </IonSelect>
      </IonItem>
      <IonItem lines="none">
        <IonButton slot="end" fill="clear" onClick={onCancel}>
          Abbrechen
        </IonButton>
        <IonButton
          slot="end"
          disabled={name.trim().length < 2}
          onClick={() =>
            void onSave({
              id: `custom-${Date.now()}`,
              name: name.trim(),
              primary: muscle,
              equipment,
              load,
              cues: [],
              alternatives: [],
              custom: true,
            })
          }
        >
          Anlegen
        </IonButton>
      </IonItem>
    </IonList>
  );
}

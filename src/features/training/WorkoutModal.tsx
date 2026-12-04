import { useEffect, useMemo, useRef, useState } from 'react';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonModal,
  IonTitle,
  IonToolbar,
  useIonActionSheet,
  useIonAlert,
} from '@ionic/react';
import { addCircleOutline, checkmark, ellipsisHorizontal, pause as pauseIcon, play, sparkles, trendingUp } from 'ionicons/icons';

import { clock, prefersReducedMotion, useNow } from '../../core/hooks';
import { beep, haptic, unlockAudio, useWakeLock } from '../../core/device';
import { native } from '../../core/native';
import { formatNumber, formatKg, withUnit } from '../../core/format';
import { parseDecimal } from '../body/useWeightPrompt';
import { getExercise, type Exercise } from './library';
import { epley1RM } from './progression';
import {
  addSet,
  adjustRest,
  completeSet,
  lastTimeText,
  nextOpen,
  pause,
  removeSet,
  resume,
  setExerciseNote,
  setSkipped,
  skipRest,
  summarize,
  swapExercise,
  uncompleteSet,
  updateSet,
  type Workout,
} from './workout';
import { contextFor, discardWorkout, finishWorkout, saveWorkout, useCustomExercises, useDoneWorkouts, useTrainingPrefs } from './trainingStore';
import { ExerciseInfoSheet, PlateSheet, WarmupSheet } from './ExerciseSheets';
import './workout.css';

interface Props {
  workout: Workout | null | undefined;
  isOpen: boolean;
  onClose: () => void;
}

type SheetState = { kind: 'info' | 'warmup' | 'plates'; exIdx: number } | null;

/**
 * Workout-Modus: große Felder für kg und Wiederholungen, vorausgefüllt mit dem
 * Vorschlag; Satz abhaken startet die Pause. Der Bildschirm bleibt an.
 */
export function WorkoutModal({ workout, isOpen, onClose }: Props) {
  const [w, setW] = useState<Workout | null>(null);
  const [loadedId, setLoadedId] = useState<number | undefined>(undefined);
  const done = useDoneWorkouts();
  const custom = useCustomExercises();
  const prefs = useTrainingPrefs();
  const [sheet, setSheet] = useState<SheetState>(null);
  const [celebration, setCelebration] = useState<string | null>(null);
  const restNotified = useRef<number | undefined>(undefined);
  const notificationId = useRef<number | undefined>(undefined);
  const [presentAlert] = useIonAlert();
  const [presentActions] = useIonActionSheet();
  const [finishing, setFinishing] = useState(false);

  // Workout aus der Datenbank übernehmen (einmal pro Workout)
  if (workout && workout.id !== loadedId) {
    setLoadedId(workout.id);
    setW(workout);
  }

  const now = useNow(1000, isOpen && !!w);
  useWakeLock(isOpen && !!w && !w.pausedAt);

  const ctx = useMemo(() => contextFor(done ?? [], custom, prefs.increments), [done, custom, prefs.increments]);

  const commit = (next: Workout) => {
    setW(next);
    void saveWorkout(next);
  };

  // Pausenende: Ton + Haptik einmal pro Pause
  useEffect(() => {
    if (!w?.restEndsAt || w.pausedAt) return;
    if (now >= w.restEndsAt && restNotified.current !== w.restEndsAt) {
      restNotified.current = w.restEndsAt;
      if (prefs.restSound) beep('rest-done');
      haptic('warning');
    }
  }, [now, w?.restEndsAt, w?.pausedAt, prefs.restSound]);

  // In der nativen App: Mitteilung zum Pausenende, falls das iPhone gesperrt wird
  useEffect(() => {
    const ends = w?.restEndsAt;
    if (!native.isNative) return;
    void (async () => {
      if (notificationId.current !== undefined) await native.cancelNotification(notificationId.current);
      notificationId.current = ends && !w?.pausedAt ? await native.scheduleNotification('Pause vorbei', 'Weiter mit dem nächsten Satz.', ends) : undefined;
    })();
  }, [w?.restEndsAt, w?.pausedAt]);

  if (!w) {
    return <IonModal isOpen={false} />;
  }

  const exOf = (id: string): Exercise => getExercise(id, custom);
  const open = nextOpen(w);
  const restLeft = w.restEndsAt ? w.restEndsAt - (w.pausedAt ?? now) : undefined;
  const summary = summarize(w);

  const onComplete = (exIdx: number, setIdx: number) => {
    unlockAudio();
    const ex = w.exercises[exIdx]!;
    const set = ex.sets[setIdx]!;
    if (set.done) {
      commit(uncompleteSet(w, exIdx, setIdx));
      return;
    }
    const r = completeSet(w, exIdx, setIdx, Date.now(), ctx.history(ex.exerciseId));
    commit(r.workout);
    haptic(r.records.length ? 'success' : 'medium');
    if (r.records.length) {
      const e1 = epley1RM(set.kg, set.reps);
      setCelebration(
        `${exOf(ex.exerciseId).name}: ${formatKg(set.kg, set.kg % 1 ? 2 : 0)} × ${set.reps}` +
          (r.records.includes('e1rm') ? ` · 1RM ≈ ${formatKg(e1, 0)}` : ''),
      );
      if (prefs.restSound) beep('record');
      window.setTimeout(() => setCelebration(null), prefersReducedMotion() ? 4000 : 3200);
    }
  };

  const exerciseMenu = (exIdx: number) => {
    const ex = w.exercises[exIdx]!;
    void presentActions({
      header: exOf(ex.exerciseId).name,
      buttons: [
        { text: 'Technik und Ersatzübungen', handler: () => setSheet({ kind: 'info', exIdx }) },
        { text: 'Aufwärmsätze', handler: () => setSheet({ kind: 'warmup', exIdx }) },
        { text: 'Scheibenrechner', handler: () => setSheet({ kind: 'plates', exIdx }) },
        {
          text: ex.note ? 'Notiz bearbeiten' : 'Notiz',
          handler: () =>
            void presentAlert({
              header: 'Notiz zur Übung',
              inputs: [{ name: 'note', type: 'textarea', value: ex.note ?? '', placeholder: 'z. B. Sitzhöhe 4, Griff eng' }],
              buttons: [
                { text: 'Abbrechen', role: 'cancel' },
                { text: 'Sichern', handler: (v: { note: string }) => commit(setExerciseNote(w, exIdx, v.note.trim())) },
              ],
            }),
        },
        ex.skipped
          ? { text: 'Doch machen', handler: () => commit(setSkipped(w, exIdx, false)) }
          : { text: 'Überspringen', handler: () => commit(setSkipped(w, exIdx, true)) },
        { text: 'Abbrechen', role: 'cancel' },
      ],
    });
  };

  const askFinish = () => {
    setFinishing(true);
  };

  const discard = () =>
    void presentAlert({
      header: 'Training verwerfen?',
      message: 'Alle Sätze dieser Einheit werden gelöscht.',
      buttons: [
        { text: 'Abbrechen', role: 'cancel' },
        {
          text: 'Verwerfen',
          role: 'destructive',
          handler: () => {
            if (w.id) void discardWorkout(w.id);
            setFinishing(false);
            setW(null);
            setLoadedId(undefined);
            onClose();
          },
        },
      ],
    });

  return (
    <IonModal isOpen={isOpen} onDidDismiss={onClose} className="gf-workout-modal">
      <IonHeader>
        <IonToolbar>
          <IonButtons slot="start">
            <IonButton onClick={onClose}>Minimieren</IonButton>
          </IonButtons>
          <IonTitle>
            <span className="gf-wo-title">{w.dayName}</span>
            <span className="gf-wo-clock gf-num" aria-label={`Trainingszeit ${clock(elapsedOf(w, now))}`}>
              {w.pausedAt ? 'Pausiert' : clock(elapsedOf(w, now))}
            </span>
          </IonTitle>
          <IonButtons slot="end">
            <IonButton strong onClick={askFinish}>
              Beenden
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent className="gf-wo-content">
        <div className="gf-wo-inner">
          <div className="gf-wo-progress" role="status">
            <span>
              {summary.doneSets} von {summary.plannedSets} Sätzen
            </span>
            <button
              className="gf-link mod-training"
              onClick={() => commit(w.pausedAt ? resume(w, Date.now()) : pause(w, Date.now()))}
              aria-label={w.pausedAt ? 'Training fortsetzen' : 'Training pausieren'}
            >
              <IonIcon icon={w.pausedAt ? play : pauseIcon} aria-hidden="true" /> {w.pausedAt ? 'Fortsetzen' : 'Pause'}
            </button>
          </div>

          {w.exercises.map((ex, exIdx) => {
            const e = exOf(ex.exerciseId);
            const history = ctx.history(ex.exerciseId);
            const last = lastTimeText(history, (kg) => withUnit(formatNumber(kg, { maxDecimals: 2 }), 'kg'));
            const isCurrent = open?.exIdx === exIdx;
            return (
              <section
                key={`${ex.plannedId}-${exIdx}`}
                className={`gf-wo-ex mod-training${isCurrent ? ' current' : ''}${ex.skipped ? ' skipped' : ''}`}
                aria-label={e.name}
              >
                <header className="gf-wo-ex-head">
                  <button className="gf-wo-ex-name" onClick={() => setSheet({ kind: 'info', exIdx })}>
                    {e.name}
                  </button>
                  <IonButton fill="clear" className="gf-wo-more" onClick={() => exerciseMenu(exIdx)} aria-label={`Optionen für ${e.name}`}>
                    <IonIcon slot="icon-only" icon={ellipsisHorizontal} />
                  </IonButton>
                </header>
                <p className="gf-wo-target">
                  {ex.target.sets} × {ex.target.repsMin}–{ex.target.repsMax} Wdh. · Pause {clock(ex.target.restSec * 1000)}
                  {ex.superset && <span className="gf-wo-superset"> · Supersatz</span>}
                  {ex.plannedId !== ex.exerciseId && <span className="gf-wo-superset"> · getauscht</span>}
                </p>
                {ex.skipped ? (
                  <p className="gf-secondary">Übersprungen.</p>
                ) : (
                  <>
                    {ex.suggestion && (
                      <p className={`gf-wo-suggestion ${ex.suggestion.kind}`}>
                        <IonIcon icon={ex.suggestion.kind === 'increase' ? trendingUp : sparkles} aria-hidden="true" />
                        <span>{ex.suggestion.text}</span>
                      </p>
                    )}
                    {last && <p className="gf-wo-last">{last}</p>}
                    {ex.note && <p className="gf-wo-note">Notiz: {ex.note}</p>}
                    <ol className="gf-wo-sets">
                      {ex.sets.map((s, setIdx) => {
                        const active = isCurrent && open?.setIdx === setIdx;
                        return (
                          <li key={setIdx} className={`gf-wo-set${s.done ? ' done' : ''}${active ? ' active' : ''}`}>
                            <span className="gf-wo-setno gf-num" aria-hidden="true">
                              {setIdx + 1}
                            </span>
                            <NumberField
                              label={`Satz ${setIdx + 1}, Gewicht in kg${e.load === 'perHand' ? ' pro Hand' : e.load === 'added' ? ' Zusatzgewicht' : ''}`}
                              value={s.kg}
                              decimals
                              unit={e.load === 'perHand' ? 'kg/Hand' : e.load === 'added' ? '+kg' : 'kg'}
                              disabled={s.done}
                              onChange={(kg) => commit(updateSet(w, exIdx, setIdx, { kg }))}
                            />
                            <span className="gf-wo-times" aria-hidden="true">
                              ×
                            </span>
                            <NumberField
                              label={`Satz ${setIdx + 1}, Wiederholungen`}
                              value={s.reps}
                              unit="Wdh."
                              disabled={s.done}
                              onChange={(reps) => commit(updateSet(w, exIdx, setIdx, { reps }))}
                            />
                            <button
                              className={`gf-wo-check${s.done ? ' done' : ''}`}
                              onClick={() => onComplete(exIdx, setIdx)}
                              aria-label={s.done ? `Satz ${setIdx + 1} wieder öffnen` : `Satz ${setIdx + 1} erledigt`}
                              aria-pressed={s.done}
                            >
                              <IonIcon icon={checkmark} aria-hidden="true" />
                            </button>
                            {s.records?.length ? (
                              <span className="gf-wo-pr" aria-label="Neuer Rekord">
                                PR
                              </span>
                            ) : null}
                            {active && (
                              <div className="gf-wo-quick" role="group" aria-label="Schnell anpassen">
                                <button onClick={() => commit(updateSet(w, exIdx, setIdx, { kg: Math.max(0, round2(s.kg - prefs.increments[e.equipment])) }))}>
                                  −{formatNumber(prefs.increments[e.equipment], { maxDecimals: 2 })} kg
                                </button>
                                <button onClick={() => commit(updateSet(w, exIdx, setIdx, { kg: round2(s.kg + prefs.increments[e.equipment]) }))}>
                                  +{formatNumber(prefs.increments[e.equipment], { maxDecimals: 2 })} kg
                                </button>
                                <button onClick={() => commit(updateSet(w, exIdx, setIdx, { reps: Math.max(0, s.reps - 1) }))}>−1 Wdh.</button>
                                <button onClick={() => commit(updateSet(w, exIdx, setIdx, { reps: s.reps + 1 }))}>+1 Wdh.</button>
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ol>
                    <div className="gf-wo-setactions">
                      <button className="gf-link mod-training" onClick={() => commit(addSet(w, exIdx))}>
                        <IonIcon icon={addCircleOutline} aria-hidden="true" /> Satz
                      </button>
                      {ex.sets.length > 1 && !ex.sets[ex.sets.length - 1]!.done && (
                        <button className="gf-link mod-neutral" onClick={() => commit(removeSet(w, exIdx, ex.sets.length - 1))}>
                          Letzten Satz entfernen
                        </button>
                      )}
                    </div>
                  </>
                )}
              </section>
            );
          })}
          <div className="gf-wo-bottom-space" />
        </div>
      </IonContent>

      {restLeft !== undefined && (
        <RestBar
          leftMs={restLeft}
          totalSec={w.restTotalSec ?? 0}
          paused={!!w.pausedAt}
          onAdjust={(d) => commit(adjustRest(w, d, Date.now()))}
          onSkip={() => commit(skipRest(w))}
        />
      )}

      {celebration && <Celebration text={celebration} />}

      {sheet?.kind === 'info' && (
        <ExerciseInfoSheet
          exercise={exOf(w.exercises[sheet.exIdx]!.exerciseId)}
          custom={custom}
          onClose={() => setSheet(null)}
          onSwap={(id) => {
            commit(swapExercise(w, sheet.exIdx, id, ctx));
            setSheet(null);
          }}
        />
      )}
      {sheet?.kind === 'warmup' && (
        <WarmupSheet
          exercise={exOf(w.exercises[sheet.exIdx]!.exerciseId)}
          workKg={w.exercises[sheet.exIdx]!.sets[0]?.kg ?? 0}
          prefs={prefs}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet?.kind === 'plates' && (
        <PlateSheet startKg={w.exercises[sheet.exIdx]!.sets.find((s) => !s.done)?.kg ?? 0} prefs={prefs} onClose={() => setSheet(null)} />
      )}

      <FinishSheet
        isOpen={finishing}
        workout={w}
        onCancel={() => setFinishing(false)}
        onDiscard={discard}
        onSave={async (note) => {
          await finishWorkout(w, note);
          setFinishing(false);
          setW(null);
          setLoadedId(undefined);
          haptic('success');
          onClose();
        }}
        exName={(id) => exOf(id).name}
        now={now}
      />
    </IonModal>
  );
}

const round2 = (v: number) => Math.round(v * 100) / 100;

function elapsedOf(w: Workout, now: number): number {
  const end = w.endedAt ?? now;
  const pausedNow = w.pausedAt ? end - w.pausedAt : 0;
  return Math.max(0, end - w.startedAt - w.pausedMs - pausedNow);
}

/** Große Zahl, beim Antippen Ziffernblock (Komma erlaubt). */
function NumberField({
  label,
  value,
  unit,
  decimals = false,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  unit: string;
  decimals?: boolean;
  disabled?: boolean;
  onChange: (v: number) => void;
}) {
  const [text, setText] = useState<string | null>(null);
  const shown = text ?? formatNumber(value, { maxDecimals: 2 });
  return (
    <label className="gf-wo-field">
      <input
        type="text"
        inputMode={decimals ? 'decimal' : 'numeric'}
        aria-label={label}
        value={shown}
        disabled={disabled}
        onFocus={(e) => {
          setText(formatNumber(value, { maxDecimals: 2 }));
          e.currentTarget.select();
        }}
        onChange={(e) => {
          setText(e.target.value);
          const v = decimals ? parseDecimal(e.target.value) : Number.parseInt(e.target.value, 10);
          if (v !== undefined && Number.isFinite(v)) onChange(v);
        }}
        onBlur={() => setText(null)}
      />
      <span className="gf-wo-unit">{unit}</span>
    </label>
  );
}

function RestBar({
  leftMs,
  totalSec,
  paused,
  onAdjust,
  onSkip,
}: {
  leftMs: number;
  totalSec: number;
  paused: boolean;
  onAdjust: (deltaSec: number) => void;
  onSkip: () => void;
}) {
  const over = leftMs <= 0;
  const ratio = totalSec > 0 ? Math.max(0, Math.min(1, leftMs / (totalSec * 1000))) : 0;
  return (
    <div className={`gf-restbar${over ? ' over' : ''}`} role="timer" aria-live={over ? 'assertive' : 'off'}>
      <div className="gf-restbar-track" aria-hidden="true">
        <div className="gf-restbar-fill" style={{ width: `${ratio * 100}%` }} />
      </div>
      <div className="gf-restbar-row">
        <button className="gf-restbar-btn" onClick={() => onAdjust(-15)} aria-label="Pause 15 Sekunden kürzer">
          −15
        </button>
        <div className="gf-restbar-time">
          <span className="gf-num">{over ? 'Los!' : clock(leftMs)}</span>
          <span className="gf-restbar-label">{paused ? 'Pausiert' : over ? 'Pause vorbei' : 'Pause'}</span>
        </div>
        <button className="gf-restbar-btn" onClick={() => onAdjust(15)} aria-label="Pause 15 Sekunden länger">
          +15
        </button>
        <button className="gf-restbar-skip" onClick={onSkip}>
          {over ? 'OK' : 'Überspringen'}
        </button>
      </div>
    </div>
  );
}

function Celebration({ text }: { text: string }) {
  const pieces = prefersReducedMotion() ? [] : Array.from({ length: 18 }, (_, i) => i);
  return (
    <div className="gf-celebrate" role="status" aria-live="polite">
      <div className="gf-celebrate-card">
        <strong>Neuer Rekord!</strong>
        <span>{text}</span>
      </div>
      {pieces.map((i) => (
        <span key={i} className="gf-confetti" style={{ ['--i' as string]: i }} aria-hidden="true" />
      ))}
    </div>
  );
}

function FinishSheet({
  isOpen,
  workout,
  onCancel,
  onDiscard,
  onSave,
  exName,
  now,
}: {
  isOpen: boolean;
  workout: Workout;
  onCancel: () => void;
  onDiscard: () => void;
  onSave: (note: string) => Promise<void>;
  exName: (id: string) => string;
  now: number;
}) {
  const [note, setNote] = useState(workout.note ?? '');
  const s = summarize(workout);
  const minutes = Math.max(1, Math.round(elapsedOf(workout, now) / 60000));
  return (
    <IonModal isOpen={isOpen} onDidDismiss={onCancel} breakpoints={[0, 0.75, 1]} initialBreakpoint={0.75}>
      <IonContent className="gf-sheet">
        <div className="gf-sheet-inner">
          <h2>Training beenden</h2>
          <div className="gf-kpi-row">
            <div className="gf-stat">
              <p className="gf-stat-label">Dauer</p>
              <p className="gf-stat-value gf-num">{minutes} min</p>
            </div>
            <div className="gf-stat">
              <p className="gf-stat-label">Sätze</p>
              <p className="gf-stat-value gf-num">
                {s.doneSets}/{s.plannedSets}
              </p>
            </div>
            <div className="gf-stat">
              <p className="gf-stat-label">Volumen</p>
              <p className="gf-stat-value gf-num">{formatNumber(Math.round(s.volumeKg))} kg</p>
            </div>
          </div>
          {s.records.length > 0 && (
            <div className="gf-finish-records">
              <h3>Neue Rekorde</h3>
              <ul>
                {s.records.map((r, i) => (
                  <li key={i}>
                    {exName(r.exerciseId)}: {formatKg(r.kg, r.kg % 1 ? 2 : 0)} × {r.reps}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <label className="gf-finish-note">
            <span>Notiz zur Einheit</span>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="Wie lief es? Schlaf, Energie, Schmerzen …" />
          </label>
          <div className="gf-sheet-actions mod-training">
            <button className="gf-button block" onClick={() => void onSave(note.trim())}>
              Training sichern
            </button>
            {s.doneSets < s.plannedSets && <p className="gf-secondary gf-footnote">Offene Sätze werden nicht gespeichert.</p>}
            <button className="gf-link mod-neutral gf-danger" onClick={onDiscard}>
              Training verwerfen
            </button>
          </div>
        </div>
      </IonContent>
    </IonModal>
  );
}


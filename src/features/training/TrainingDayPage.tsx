import { useState } from 'react';
import { IonItem, IonLabel, IonList } from '@ionic/react';

import { useApp } from '../../app/AppContext';
import { formatDuration, plural } from '../../core/format';
import { clock } from '../../core/hooks';
import { dayById, estimatedMinutes, exerciseOf, setsOfDay, type TrainingDayId } from './plan';
import { useActiveWorkout, useCustomExercises, usePlan } from './trainingStore';
import { ExerciseInfoSheet } from './ExerciseSheets';
import type { Exercise } from './library';
import { Page } from '../../ui/Page';
import './training.css';

export function TrainingDayPage({ dayId }: { dayId: TrainingDayId }) {
  const plan = usePlan();
  const custom = useCustomExercises();
  const active = useActiveWorkout();
  const { startWorkout, openWorkout } = useApp();
  const [info, setInfo] = useState<Exercise | null>(null);
  const day = dayById(dayId, plan);
  return (
    <Page
      title={day.name}
      backText="Training"
      subtitle={`${day.focus} · ${plural(setsOfDay(day), 'Satz', 'Sätze')} · ca.\u00a0${formatDuration(estimatedMinutes(day))}`}
    >
      <div className="mod-training">
        {active ? (
          <button className="gf-button block" onClick={openWorkout}>
            Laufendes Training ({active.dayName}) fortsetzen
          </button>
        ) : (
          <button className="gf-button block" onClick={() => void startWorkout(day.id)}>
            {day.name} jetzt starten
          </button>
        )}
      </div>
      <IonList inset className="gf-list" aria-label={`Übungen ${day.name}`}>
        {day.exercises.map((p, i) => {
          const ex = exerciseOf(p, custom);
          const partner = p.superset ? day.exercises.find((o) => o !== p && o.superset === p.superset) : undefined;
          return (
            <IonItem key={`${p.exerciseId}-${i}`} lines="full" button detail={false} onClick={() => setInfo(ex)}>
              <span slot="start" className="gf-step gf-num" aria-hidden="true">
                {i + 1}
              </span>
              <IonLabel className="ion-text-wrap">
                <h3>{ex.name}</h3>
                <p>
                  {p.sets} × {p.repsMin}–{p.repsMax} Wdh. · Pause {clock(p.restSec * 1000)}
                </p>
                {partner && <p className="gf-superset">Supersatz mit {exerciseOf(partner, custom).name}</p>}
                {p.note && <p>{p.note}</p>}
              </IonLabel>
            </IonItem>
          );
        })}
      </IonList>
      <section className="gf-card mod-training">
        <p className="gf-secondary">
          Antippen zeigt Technik und Ersatzübungen. Startgewichte trägst du beim ersten Training ein: ein Gewicht, mit dem
          du die untere Wiederholungszahl schaffst und noch etwa zwei übrig hättest. Schaffst du in allen Sätzen das obere
          Ende, schlägt die App beim nächsten Mal mehr Gewicht vor.
        </p>
      </section>
      {info && <ExerciseInfoSheet exercise={info} custom={custom} onClose={() => setInfo(null)} />}
    </Page>
  );
}

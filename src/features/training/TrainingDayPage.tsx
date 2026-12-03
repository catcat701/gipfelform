import { IonItem, IonLabel, IonList } from '@ionic/react';

import { formatDuration, plural } from '../../core/format';
import { dayById, estimatedMinutes, exerciseOf, setsOfDay, type TrainingDayId } from './plan';
import { Page } from '../../ui/Page';
import './training.css';

const restText = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

export function TrainingDayPage({ dayId }: { dayId: TrainingDayId }) {
  const day = dayById(dayId);
  return (
    <Page
      title={day.name}
      backText="Training"
      subtitle={`${day.focus} · ${plural(setsOfDay(day), 'Satz', 'Sätze')} · ca.\u00a0${formatDuration(estimatedMinutes(day))}`}
    >
      <IonList inset className="gf-list" aria-label={`Übungen ${day.name}`}>
        {day.exercises.map((p, i) => {
          const ex = exerciseOf(p);
          const partner = p.superset ? day.exercises.find((o) => o !== p && o.superset === p.superset) : undefined;
          return (
            <IonItem key={p.exerciseId} lines="full">
              <span slot="start" className="gf-step gf-num" aria-hidden="true">
                {i + 1}
              </span>
              <IonLabel className="ion-text-wrap">
                <h3>{ex.name}</h3>
                <p>
                  {p.sets} × {p.repsMin}–{p.repsMax} Wdh. · Pause {restText(p.restSec)}
                </p>
                {partner && <p className="gf-superset">Supersatz mit {exerciseOf(partner).name}</p>}
                {p.note && <p>{p.note}</p>}
              </IonLabel>
            </IonItem>
          );
        })}
      </IonList>
      <section className="gf-card mod-training">
        <p className="gf-secondary">
          Startgewichte trägst du beim ersten Training ein: ein Gewicht, mit dem du die untere Wiederholungszahl schaffst
          und noch etwa zwei Wiederholungen übrig hättest. Schaffst du in allen Sätzen das obere Ende, schlägt die App
          beim nächsten Mal mehr Gewicht vor.
        </p>
      </section>
    </Page>
  );
}

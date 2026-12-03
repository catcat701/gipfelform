import { formatLongDate, plural } from '../../core/format';
import { trainingCalendar } from './stats';
import type { Workout } from './workout';

const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

/**
 * Trainingskalender: eine Spalte pro Woche, eine Zeile pro Wochentag.
 * Die Tönung steigt mit der Zahl der Sätze (eine Farbe, hell → dunkel);
 * jeder Tag hat einen vollständigen Text für VoiceOver.
 */
export function TrainingCalendar({ workouts, today }: { workouts: readonly Workout[]; today: string }) {
  const days = trainingCalendar(workouts, today, 12);
  const weeks: (typeof days)[] = [];
  days.forEach((d, i) => {
    const w = Math.floor(i / 7);
    (weeks[w] ??= []).push(d);
  });
  const count = days.filter((d) => d.workouts > 0).length;
  const level = (sets: number) => (sets === 0 ? 0 : sets < 12 ? 1 : sets < 18 ? 2 : 3);
  return (
    <div className="gf-cal">
      <div className="gf-cal-grid" role="list" aria-label={`Trainingstage der letzten 12 Wochen: ${count}`}>
        <div className="gf-cal-labels" aria-hidden="true">
          {WEEKDAYS.map((d, i) => (
            <span key={d}>{i % 2 === 0 ? d : ''}</span>
          ))}
        </div>
        {weeks.map((week, wi) => (
          <div key={wi} className="gf-cal-week">
            {week.map((d) => (
              <span
                key={d.date}
                role="listitem"
                className={`gf-cal-day l${level(d.sets)}${d.date === today ? ' today' : ''}`}
                aria-label={`${formatLongDate(d.date)}: ${d.workouts ? `Training, ${plural(d.sets, 'Satz', 'Sätze')}` : 'kein Training'}`}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="gf-cal-legend" aria-hidden="true">
        <span>weniger</span>
        <span className="gf-cal-day l0" />
        <span className="gf-cal-day l1" />
        <span className="gf-cal-day l2" />
        <span className="gf-cal-day l3" />
        <span>mehr Sätze</span>
      </div>
    </div>
  );
}

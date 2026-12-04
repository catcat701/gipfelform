import { useIonToast } from '@ionic/react';
import { pulseOutline } from 'ionicons/icons';

import { formatKcal, formatNumber, MINUS, NBSP } from '../../core/format';
import { useProfile } from '../../core/store';
import { MIN_LOGGED_DAYS, MIN_WEIGH_INS } from './adaptive';
import { applyTdeeOffset, useAdaptiveEstimate } from './useAdaptive';
import { Card } from '../../ui/Card';
import { MeterList } from '../../ui/Meter';

const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? MINUS : '±'}${formatNumber(Math.abs(n))}${NBSP}kcal`;

/**
 * Adaptiver Bedarf: zeigt, was du laut Essen und Gewichtstrend wirklich
 * verbrauchst, und schlägt eine Korrektur der Ziele vor. Nie automatisch.
 */
export function AdaptiveCard() {
  const r = useAdaptiveEstimate();
  const profile = useProfile();
  const [presentToast] = useIonToast();
  if (!r || !profile) return null;
  const current = profile.tdeeOffsetKcal ?? 0;
  const diff = r.suggestedOffset - current;

  return (
    <Card mod="mod-nutrition" icon={pulseOutline} title="Dein tatsächlicher Bedarf">
      {!r.ok ? (
        <>
          <p className="gf-secondary">
            Sobald genug Daten da sind, vergleicht die App deine Ziele mit dem, was du wirklich verbrauchst. Dafür braucht sie aus
            den letzten vier Wochen:
          </p>
          <MeterList
            items={[
              { name: 'Tage eingetragen', value: r.loggedDays, target: MIN_LOGGED_DAYS, unit: 'Tage' },
              { name: 'Gewogen', value: r.weighIns, target: MIN_WEIGH_INS, unit: '×' },
            ]}
            color="var(--gf-nutrition)"
          />
        </>
      ) : (
        <>
          <dl className="gf-adaptive">
            <div>
              <dt>Laut Formel</dt>
              <dd className="gf-num">{formatKcal(r.expected)}</dd>
            </div>
            <div>
              <dt>Tatsächlich</dt>
              <dd className="gf-num">{formatKcal(r.observed)}</dd>
            </div>
          </dl>
          <p className="gf-secondary gf-footnote">
            {formatNumber(r.loggedDays)} Tage, Ø {formatKcal(r.avgIntake)} gegessen, Gewichtstrend {r.weeklyKg >= 0 ? '+' : MINUS}
            {formatNumber(Math.abs(r.weeklyKg), { maxDecimals: 2 })}
            {NBSP}kg/Woche.
          </p>
          {Math.abs(diff) >= 30 ? (
            <button
              className="gf-button block"
              onClick={() =>
                void applyTdeeOffset(r.suggestedOffset || undefined).then(() =>
                  presentToast({ message: `Ziele angepasst: ${signed(r.suggestedOffset)} pro Tag.`, duration: 2500, position: 'top' }),
                )
              }
            >
              Ziele um {signed(diff)} anpassen
            </button>
          ) : (
            <p className="gf-secondary">Deine Ziele passen – keine Anpassung nötig.</p>
          )}
          {current !== 0 && (
            <button className="gf-link mod-nutrition" onClick={() => void applyTdeeOffset(undefined)}>
              Korrektur ({signed(current)}) zurücksetzen
            </button>
          )}
        </>
      )}
    </Card>
  );
}

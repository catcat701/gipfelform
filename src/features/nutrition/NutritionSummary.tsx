import { formatNumber } from '../../core/format';
import type { DayData } from '../../core/store';
import type { Targets } from './targets';
import { Ring } from '../../ui/Ring';
import { MeterList } from '../../ui/Meter';
import './nutrition.css';

interface Props {
  day: DayData;
  targets: Targets;
}

/**
 * Kalorienring mit großer „übrig"-Zahl, daneben Protein, Kohlenhydrate und
 * Fett als Meter-Liste. Was noch fehlt, ist die wichtigste Zahl des Tages.
 */
export function NutritionSummary({ day, targets }: Props) {
  const eaten = Math.round(day.totals.kcal);
  const left = targets.kcal - eaten;
  return (
    <div className="gf-nutri-summary">
      <Ring
        value={eaten}
        max={targets.kcal}
        color="var(--gf-nutrition)"
        label={`${formatNumber(eaten)} von ${formatNumber(targets.kcal)} Kilokalorien gegessen, ${
          left >= 0 ? `${formatNumber(left)} übrig` : `${formatNumber(-left)} über dem Ziel`
        }`}
      >
        <span className="gf-ring-value gf-num">{formatNumber(Math.abs(left))}</span>
        <span className="gf-ring-caption">{left >= 0 ? 'kcal übrig' : 'kcal drüber'}</span>
      </Ring>
      <MeterList
        color="var(--gf-nutrition)"
        items={[
          { name: 'Protein', value: day.totals.proteinG, target: targets.proteinG, unit: 'g' },
          { name: 'Kohlenhydrate', value: day.totals.carbsG, target: targets.carbsG, unit: 'g' },
          { name: 'Fett', value: day.totals.fatG, target: targets.fatG, unit: 'g' },
        ]}
      />
    </div>
  );
}

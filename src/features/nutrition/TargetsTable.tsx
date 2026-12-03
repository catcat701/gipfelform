import { formatNumber } from '../../core/format';
import { DAY_TYPE_LABELS, type DayType, type Targets } from './targets';
import './nutrition.css';

interface Props {
  targets: Record<DayType, Targets>;
  current?: DayType;
}

/** Tabelle der Tagesziele je Tagestyp – die Zahlen selbst sind die Darstellung. */
export function TargetsTable({ targets, current }: Props) {
  const rows: DayType[] = ['rest', 'training', 'ski'];
  return (
    <table className="gf-targets-table">
      <thead>
        <tr>
          <th scope="col">Tag</th>
          <th scope="col">kcal</th>
          <th scope="col">Protein</th>
          <th scope="col">KH</th>
          <th scope="col">Fett</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((t) => {
          const v = targets[t];
          return (
            <tr key={t} className={t === current ? 'gf-current' : undefined} aria-current={t === current ? 'true' : undefined}>
              <th scope="row">{DAY_TYPE_LABELS[t]}</th>
              <td>{formatNumber(v.kcal)}</td>
              <td>{v.proteinG} g</td>
              <td>{v.carbsG} g</td>
              <td>{v.fatG} g</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

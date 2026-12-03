import { formatNumber, NBSP } from '../core/format';
import './meter.css';

export interface MeterItem {
  name: string;
  value: number;
  target: number;
  unit: string;
  /** Nachkommastellen für Anzeige (z. B. 2 bei Litern). */
  decimals?: number;
}

interface MeterListProps {
  items: MeterItem[];
  /** Modulfarbe der Balken. */
  color: string;
}

/**
 * Meter-Liste: pro Zeile Name, Balken und Zahl, Balken bündig untereinander.
 * Die Zahl zeigt, was noch fehlt – darum geht es beim Essen über den Tag.
 */
export function MeterList({ items, color }: MeterListProps) {
  return (
    <ul className="gf-meters" style={{ ['--meter-color' as string]: color }}>
      {items.map((it) => {
        const fmt = (v: number) => formatNumber(v, { maxDecimals: it.decimals ?? 0 });
        const ratio = it.target > 0 ? Math.min(it.value / it.target, 1) : 0;
        const left = it.target - it.value;
        const shownLeft = fmt(Math.abs(left));
        const reached = shownLeft === fmt(0);
        const status = reached ? 'Ziel erreicht' : left > 0 ? `${shownLeft}${NBSP}${it.unit} übrig` : `${shownLeft}${NBSP}${it.unit} drüber`;
        return (
          <li key={it.name} className="gf-meter">
            <div className="gf-meter-text">
              <span className="gf-meter-name">{it.name}</span>
              <span className="gf-meter-status">{status}</span>
            </div>
            <div
              className="gf-meter-bar"
              role="meter"
              aria-label={it.name}
              aria-valuemin={0}
              aria-valuemax={it.target}
              aria-valuenow={it.value}
              aria-valuetext={`${fmt(it.value)} von ${fmt(it.target)} ${it.unit}, ${status}`}
            >
              <div className="gf-meter-fill" style={{ width: `${ratio * 100}%` }} />
            </div>
            <span className="gf-meter-figure gf-num" aria-hidden="true">
              {fmt(it.value)}
              <span className="gf-secondary">
                {' '}
                / {fmt(it.target)}
                {NBSP}
                {it.unit}
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

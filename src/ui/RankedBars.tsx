import { formatNumber } from '../core/format';
import './bars.css';

interface RankedBarsProps {
  items: { name: string; value: number }[];
  /** Farbe der Balken (eine Farbe – die Länge trägt den Wert). */
  color: string;
  unit?: string;
}

/**
 * Rangliste als horizontale Balken, größter Wert zuerst, Wert an der Spitze.
 * Alle Zahlen stehen als Text da – die Balken sind nur die Form dazu.
 */
export function RankedBars({ items, color, unit = '' }: RankedBarsProps) {
  const sorted = [...items].sort((a, b) => b.value - a.value);
  const max = Math.max(1, ...sorted.map((i) => i.value));
  return (
    <ul className="gf-bars" style={{ ['--bar-color' as string]: color }}>
      {sorted.map((it) => (
        <li key={it.name}>
          <span className="gf-bars-name">{it.name}</span>
          <span className="gf-bars-track" aria-hidden="true">
            <span className="gf-bars-fill" style={{ width: `${(it.value / max) * 100}%` }} />
          </span>
          <span className="gf-bars-value gf-tabular">
            {formatNumber(it.value)}
            {unit && <span className="gf-visually-hidden"> {unit}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

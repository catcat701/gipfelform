import type { ReactNode } from 'react';
import './ring.css';

interface RingProps {
  value: number;
  max: number;
  /** CSS-Farbe der Füllung (Modulfarbe). */
  color: string;
  size?: number;
  stroke?: number;
  /** Vollständige Beschreibung für VoiceOver, z. B. „1.240 von 2.830 kcal gegessen". */
  label: string;
  children?: ReactNode;
}

/**
 * Kapazitäts-Anzeige als Ring (wie die Aktivitätsringe). Die Spur ist ein
 * hellerer Ton derselben Farbe. Über 100 % bleibt der Ring voll und eine
 * zweite, dunklere Runde zeigt das Mehr – die Zahl in der Mitte sagt es genau.
 */
export function Ring({ value, max, color, size = 148, stroke = 14, label, children }: RingProps) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const ratio = max > 0 ? Math.max(0, value / max) : 0;
  const first = Math.min(ratio, 1);
  const over = Math.min(Math.max(ratio - 1, 0), 1);
  return (
    <div className="gf-ring" style={{ ['--ring-size' as string]: `${size / 17}rem`, ['--ring-color' as string]: color }} role="img" aria-label={label}>
      <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle className="gf-ring-track" cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} fill="none" />
        {first > 0 && (
          <circle
            className="gf-ring-fill"
            cx={size / 2}
            cy={size / 2}
            r={r}
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${first * c} ${c}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        )}
        {over > 0 && (
          <circle
            className="gf-ring-over"
            cx={size / 2}
            cy={size / 2}
            r={r}
            strokeWidth={stroke}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${over * c} ${c}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        )}
      </svg>
      {children && <div className="gf-ring-center">{children}</div>}
    </div>
  );
}

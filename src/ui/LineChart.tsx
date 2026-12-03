import { useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import './chart.css';

export interface ChartPoint {
  x: number;
  y: number;
}

interface LineChartProps {
  points: ChartPoint[];
  /** Beschreibung für VoiceOver und Tabellen-Überschrift. */
  label: string;
  formatY: (y: number) => string;
  formatX: (x: number) => string;
  /** Linienfarbe (Modulfarbe). */
  color: string;
  height?: number;
  /** Optionale Ziellinie (z. B. Kalorienziel). */
  goal?: { y: number; label: string };
  /** Punkte als Säulen statt Linie (z. B. kcal pro Tag). */
  bars?: boolean;
}

const WIDTH = 340;
const PAD = { top: 12, right: 10, bottom: 24, left: 44 };

/** Saubere Achsenwerte (1, 2, 2,5, 5 × 10^n). */
export function niceTicks(min: number, max: number, count = 4): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [];
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const span = max - min;
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  const start = Math.floor(min / step) * step;
  const end = Math.ceil(max / step) * step;
  const out: number[] = [];
  for (let v = start; v <= end + step / 2; v += step) out.push(Math.round(v * 1e6) / 1e6);
  return out;
}

/**
 * Linien- oder Säulendiagramm mit Fadenkreuz: Finger oder Pfeiltasten wählen
 * den nächsten Punkt, die Werte stehen darüber. Darunter lässt sich alles als
 * Tabelle anzeigen – kein Wert ist nur per Antippen erreichbar.
 */
export function LineChart({ points, label, formatY, formatX, color, height = 180, goal, bars = false }: LineChartProps) {
  const id = useId();
  const svgRef = useRef<SVGSVGElement>(null);
  const [sel, setSel] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);

  const geo = useMemo(() => {
    if (points.length === 0) return null;
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y).concat(goal ? [goal.y] : []);
    const xMin = Math.min(...xs);
    const xMax = Math.max(...xs);
    const yMinRaw = bars ? 0 : Math.min(...ys);
    const yMaxRaw = Math.max(...ys);
    const ticks = niceTicks(yMinRaw, yMaxRaw, 3);
    const yMin = ticks[0] ?? yMinRaw;
    const yMax = ticks[ticks.length - 1] ?? yMaxRaw;
    const plotW = WIDTH - PAD.left - PAD.right;
    const plotH = height - PAD.top - PAD.bottom;
    const sx = (x: number) => (xMax === xMin ? PAD.left + plotW / 2 : PAD.left + ((x - xMin) / (xMax - xMin)) * plotW);
    const sy = (y: number) => PAD.top + (1 - (y - yMin) / (yMax - yMin || 1)) * plotH;
    return { sx, sy, ticks, plotW, plotH, yMin };
  }, [points, goal, bars, height]);

  if (!geo || points.length === 0) return <p className="gf-secondary">Noch keine Daten.</p>;
  const { sx, sy, ticks, plotW } = geo;
  const barW = Math.max(3, Math.min(18, (plotW / points.length) * 0.6));

  const pick = (clientX: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * WIDTH;
    let best = 0;
    let bestD = Infinity;
    points.forEach((p, i) => {
      const d = Math.abs(sx(p.x) - x);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    setSel(best);
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') setSel((s) => Math.min(points.length - 1, (s ?? -1) + 1));
    else if (e.key === 'ArrowLeft') setSel((s) => Math.max(0, (s ?? points.length) - 1));
    else return;
    e.preventDefault();
  };

  const path = points.map((p, i) => `${i ? 'L' : 'M'}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join(' ');
  const selected = sel !== null ? points[sel] : undefined;
  const last = points[points.length - 1]!;

  return (
    <figure className="gf-chart" style={{ ['--chart-color' as string]: color }}>
      <div className="gf-chart-readout" aria-live="polite">
        {selected ? (
          <>
            <strong className="gf-num">{formatY(selected.y)}</strong> <span>{formatX(selected.x)}</span>
          </>
        ) : (
          <>
            <strong className="gf-num">{formatY(last.y)}</strong> <span>zuletzt, {formatX(last.x)}</span>
          </>
        )}
      </div>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${WIDTH} ${height}`}
        role="img"
        aria-label={`${label}. ${points.length} Werte, zuletzt ${formatY(last.y)}. Pfeiltasten wählen einzelne Werte.`}
        tabIndex={0}
        onKeyDown={onKey}
        onPointerDown={(e: PointerEvent) => pick(e.clientX)}
        onPointerMove={(e: PointerEvent) => (e.buttons || e.pointerType !== 'mouse' ? pick(e.clientX) : pick(e.clientX))}
        onPointerLeave={() => setSel(null)}
        onBlur={() => setSel(null)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line className="grid" x1={PAD.left} x2={WIDTH - PAD.right} y1={sy(t)} y2={sy(t)} />
            <text className="tick" x={PAD.left - 6} y={sy(t) + 4} textAnchor="end">
              {formatY(t)}
            </text>
          </g>
        ))}
        {goal && (
          <g>
            <line className="goal" x1={PAD.left} x2={WIDTH - PAD.right} y1={sy(goal.y)} y2={sy(goal.y)} />
            <text className="tick" x={WIDTH - PAD.right} y={sy(goal.y) - 4} textAnchor="end">
              {goal.label}
            </text>
          </g>
        )}
        {bars ? (
          points.map((p, i) => (
            <rect
              key={i}
              className={`bar${sel === i ? ' sel' : ''}`}
              x={sx(p.x) - barW / 2}
              y={sy(p.y)}
              width={barW}
              height={Math.max(0, sy(geo.yMin) - sy(p.y))}
              rx={Math.min(4, barW / 2)}
            />
          ))
        ) : (
          <>
            <path className="line" d={path} />
            <circle className="end" cx={sx(last.x)} cy={sy(last.y)} r={4.5} />
          </>
        )}
        <text className="tick" x={PAD.left} y={height - 6} textAnchor="start">
          {formatX(points[0]!.x)}
        </text>
        <text className="tick" x={WIDTH - PAD.right} y={height - 6} textAnchor="end">
          {formatX(last.x)}
        </text>
        {selected && (
          <g>
            <line className="cross" x1={sx(selected.x)} x2={sx(selected.x)} y1={PAD.top} y2={height - PAD.bottom} />
            {!bars && <circle className="dot" cx={sx(selected.x)} cy={sy(selected.y)} r={5} />}
          </g>
        )}
      </svg>
      <button className="gf-link mod-neutral gf-chart-toggle" onClick={() => setShowTable((v) => !v)} aria-expanded={showTable} aria-controls={id}>
        {showTable ? 'Tabelle ausblenden' : 'Als Tabelle'}
      </button>
      {showTable && (
        <table id={id} className="gf-chart-table">
          <caption className="gf-visually-hidden">{label}</caption>
          <tbody>
            {[...points].reverse().map((p, i) => (
              <tr key={i}>
                <th scope="row">{formatX(p.x)}</th>
                <td className="gf-tabular">{formatY(p.y)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </figure>
  );
}

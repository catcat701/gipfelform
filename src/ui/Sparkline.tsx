interface SparklineProps {
  values: number[];
  /** Beschreibung für VoiceOver. */
  label: string;
  width?: number;
  height?: number;
}

/**
 * Mini-Verlauf: Linie in Zurückhaltungs-Grau, der aktuelle Wert als Punkt in
 * der Modulfarbe (mit 2-px-Flächenring). Kein Raster, keine Achsen – die
 * Zahl daneben trägt den Wert, die Linie nur die Richtung.
 */
export function Sparkline({ values, label, width = 160, height = 36 }: SparklineProps) {
  if (values.length < 2) return null;
  const pad = 5;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const x = (i: number) => pad + (i / (values.length - 1)) * (width - 2 * pad);
  const y = (v: number) => pad + (1 - (v - min) / span) * (height - 2 * pad);
  const pts = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
  const last = values[values.length - 1]!;
  const area = `M${x(0).toFixed(1)},${height} L${pts.join(' L')} L${x(values.length - 1).toFixed(1)},${height} Z`;
  return (
    <svg className="gf-sparkline" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
      <path className="area" d={area} />
      <polyline className="line" points={pts.join(' ')} />
      <circle className="now" cx={x(values.length - 1)} cy={y(last)} r={4.5} />
    </svg>
  );
}

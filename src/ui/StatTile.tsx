import type { ReactNode } from 'react';
import './stat.css';

interface StatTileProps {
  label: string;
  value: string;
  /** Kleine Zeile unter dem Wert, z. B. Veränderung oder Kontext. */
  detail?: ReactNode;
  /** Modul-Klasse für die Farbe einer Mini-Grafik (mod-ski, …). */
  mod?: string;
  children?: ReactNode;
}

/** Kennzahl-Kachel: Bezeichnung, großer Wert, optional Detail und Mini-Grafik. */
export function StatTile({ label, value, detail, mod = 'mod-neutral', children }: StatTileProps) {
  return (
    <div className={`gf-stat ${mod}`}>
      <p className="gf-stat-label">{label}</p>
      <p className="gf-stat-value gf-num">{value}</p>
      {detail && <p className="gf-stat-detail">{detail}</p>}
      {children}
    </div>
  );
}

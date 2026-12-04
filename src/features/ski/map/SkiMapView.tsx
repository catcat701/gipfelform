import { lazy, Suspense } from 'react';
import type { SkiMapProps } from './SkiMap';
import { SPEED_LABELS } from './mapColors';
import './map.css';

const SkiMapImpl = lazy(() => import('./SkiMap'));

/** Karte – lädt MapLibre erst bei Bedarf. */
export function SkiMapView(props: SkiMapProps) {
  return (
    <Suspense fallback={<div className="gf-map-placeholder" aria-hidden="true" />}>
      <SkiMapImpl {...props} />
    </Suspense>
  );
}

/** Legende der Tempostufen (Farbe allein trägt keine Information: Stufen stehen als Text daneben). */
export function SpeedLegend() {
  return (
    <ul className="gf-legend" aria-label="Legende: Tempo in Kilometern pro Stunde">
      <li className="gf-legend-title">km/h</li>
      {SPEED_LABELS.map((l, i) => (
        <li key={l}>
          <span className="gf-legend-swatch" style={{ background: `var(--gf-speed-${i})` }} aria-hidden="true" />
          {l}
        </li>
      ))}
    </ul>
  );
}

/** Quellenangabe der Karte (ODbL verlangt die Nennung von OpenStreetMap). */
export function MapAttribution() {
  return (
    <p className="gf-map-attrib">
      Karte: <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap-Mitwirkende</a> · Höhen:
      Copernicus DEM
    </p>
  );
}

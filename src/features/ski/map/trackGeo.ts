/** Spur → GeoJSON für die Karte: Abfahrten nach Tempostufe, Lifte, Rest. */
import type { Feature, FeatureCollection } from 'geojson';
import type { ProcessedTrack } from '../engine/analyze';
import { speedBin } from './mapColors';

export function trackFeatures(track: ProcessedTrack): FeatureCollection {
  const features: Feature[] = [];
  const n = track.t.length;
  let coords: [number, number][] = [];
  let key = '';
  let props: Record<string, string | number> = {};
  const flush = () => {
    if (coords.length > 1) features.push({ type: 'Feature', properties: props, geometry: { type: 'LineString', coordinates: coords } });
    coords = [];
  };
  for (let i = 1; i < n; i++) {
    const act = track.act[i]!;
    if (act === 'gap') {
      flush();
      key = '';
      continue;
    }
    const kind = act === 'lift' ? 'lift' : act === 'downhill' ? 'run' : 'other';
    const bin = kind === 'run' ? speedBin(track.speed[i]! * 3.6) : -1;
    const k = `${kind}:${bin}`;
    const prev: [number, number] = [track.lon[i - 1]!, track.lat[i - 1]!];
    if (k !== key) {
      flush();
      coords = [prev];
      key = k;
      props = { kind, bin };
    }
    coords.push([track.lon[i]!, track.lat[i]!]);
  }
  flush();
  return { type: 'FeatureCollection', features };
}

/** Begrenzungsrahmen [w, s, e, n] einer Spur. */
export function trackBounds(track: Pick<ProcessedTrack, 'lon' | 'lat'>): [number, number, number, number] | undefined {
  if (!track.lon.length) return undefined;
  let w = Infinity, s = Infinity, e = -Infinity, nn = -Infinity;
  for (let i = 0; i < track.lon.length; i++) {
    w = Math.min(w, track.lon[i]!);
    e = Math.max(e, track.lon[i]!);
    s = Math.min(s, track.lat[i]!);
    nn = Math.max(nn, track.lat[i]!);
  }
  return [w, s, e, nn];
}

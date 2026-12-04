/**
 * GPX lesen und schreiben. So kommen Aufzeichnungen aus anderen Apps
 * (z. B. „Open GPX Tracker“, die bei gesperrtem iPhone weiter aufzeichnet)
 * in Gipfelform – und deine Skitage als Datei wieder hinaus.
 * Bewusst ohne XML-Bibliothek: GPX ist einfach aufgebaut, und so läuft das
 * Einlesen überall (auch in Tests ohne Browser).
 */
import { toDayKey, type DayKey } from '../../../core/dates';
import type { TrackPoint } from '../types';

export interface GpxTrack {
  name?: string;
  points: TrackPoint[];
}

const decode = (s: string) =>
  s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, '&')
    .trim();

const attr = (attrs: string, name: string) => {
  const m = new RegExp(`\\b${name}\\s*=\\s*["']([^"']+)["']`).exec(attrs);
  return m ? Number(m[1]) : NaN;
};
const tag = (inner: string, name: string) => {
  const m = new RegExp(`<(?:\\w+:)?${name}\\b[^>]*>([^<]*)</(?:\\w+:)?${name}>`).exec(inner);
  return m ? m[1]!.trim() : undefined;
};

function parsePoints(block: string, kind: 'trkpt' | 'rtept'): TrackPoint[] {
  const out: TrackPoint[] = [];
  const re = new RegExp(`<${kind}\\b([^>]*?)(?:/>|>([\\s\\S]*?)</${kind}>)`, 'g');
  for (const m of block.matchAll(re)) {
    const lat = attr(m[1]!, 'lat');
    const lon = attr(m[1]!, 'lon');
    const inner = m[2] ?? '';
    const time = tag(inner, 'time');
    const t = time ? Date.parse(time) : NaN;
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180 || !Number.isFinite(t)) continue;
    const p: TrackPoint = { t, lat, lon };
    const ele = Number(tag(inner, 'ele'));
    if (tag(inner, 'ele') !== undefined && Number.isFinite(ele)) p.alt = ele;
    const speed = Number(tag(inner, 'speed'));
    if (tag(inner, 'speed') !== undefined && Number.isFinite(speed) && speed >= 0) p.speed = speed;
    const hacc = Number(tag(inner, 'hAcc') ?? tag(inner, 'horizontalAccuracy'));
    const hdop = Number(tag(inner, 'hdop'));
    if (Number.isFinite(hacc) && hacc > 0) p.acc = hacc;
    else if (Number.isFinite(hdop) && hdop > 0) p.acc = Math.round(hdop * 5 * 10) / 10;
    out.push(p);
  }
  return out;
}

/** Liest alle Spuren einer GPX-Datei (Segmente einer Spur werden zusammengefügt). */
export function parseGpx(xml: string): GpxTrack[] {
  if (!/<gpx[\s>]/i.test(xml)) throw new Error('Das ist keine GPX-Datei.');
  const tracks: GpxTrack[] = [];
  for (const m of xml.matchAll(/<trk\b[^>]*>([\s\S]*?)<\/trk>/g)) {
    const body = m[1]!;
    const name = /<name\b[^>]*>([\s\S]*?)<\/name>/.exec(body.split(/<trkseg/)[0] ?? '')?.[1];
    const points = parsePoints(body, 'trkpt');
    if (points.length) tracks.push({ ...(name ? { name: decode(name) } : {}), points });
  }
  if (!tracks.length) {
    for (const m of xml.matchAll(/<rte\b[^>]*>([\s\S]*?)<\/rte>/g)) {
      const points = parsePoints(m[1]!, 'rtept');
      if (points.length) tracks.push({ points });
    }
  }
  if (!tracks.length) throw new Error('Keine Punkte mit Zeitangabe gefunden.');
  return tracks;
}

/** Punkte nach lokalem Datum aufteilen (eine Datei kann mehrere Tage enthalten). */
export function splitByDay(points: readonly TrackPoint[]): Map<DayKey, TrackPoint[]> {
  const days = new Map<DayKey, TrackPoint[]>();
  for (const p of [...points].sort((a, b) => a.t - b.t)) {
    const key = toDayKey(new Date(p.t));
    const list = days.get(key) ?? [];
    list.push(p);
    days.set(key, list);
  }
  return days;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Schreibt eine Spur als GPX 1.1. */
export function toGpx(points: readonly TrackPoint[], name: string): string {
  const rows = points.map((p) => {
    const ele = p.alt !== undefined ? `<ele>${p.alt.toFixed(1)}</ele>` : '';
    return `<trkpt lat="${p.lat.toFixed(7)}" lon="${p.lon.toFixed(7)}">${ele}<time>${new Date(p.t).toISOString()}</time></trkpt>`;
  });
  const start = points[0] ? new Date(points[0].t).toISOString() : new Date().toISOString();
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<gpx version="1.1" creator="Gipfelform" xmlns="http://www.topografix.com/GPX/1/1">',
    `<metadata><name>${esc(name)}</name><time>${start}</time></metadata>`,
    `<trk><name>${esc(name)}</name><trkseg>`,
    ...rows,
    '</trkseg></trk>',
    '</gpx>',
    '',
  ].join('\n');
}

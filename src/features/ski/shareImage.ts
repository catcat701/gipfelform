/**
 * Teilen-Bild eines Skitags (1080 × 1350, Hochformat für Nachrichten und
 * Stories): Schummerung aus dem Höhenmodell, Pisten und Lifte, die eigene
 * Spur nach Tempo eingefärbt, dazu die wichtigsten Zahlen. Alles wird auf
 * dem Gerät gezeichnet – kein Server, keine Kacheln.
 */
import { formatKm, formatKmh, formatMeters, formatNumber } from '../../core/format';
import type { ProcessedTrack } from './engine/analyze';
import type { SkiData } from './engine/skiData';
import { SPEED_RAMP, speedBin } from './map/mapColors';
import type { SkiDaySummary } from './types';

export interface ShareInput {
  data?: SkiData;
  track: ProcessedTrack;
  summary: SkiDaySummary;
  areaName: string;
  dateLabel: string;
  dark?: boolean;
}

const W = 1080;
const H = 1350;
const MAP = { x: 54, y: 54, w: 972, h: 780, r: 44 };
const FONT = '-apple-system, BlinkMacSystemFont, system-ui, sans-serif';
const ROUNDED = 'ui-rounded, "SF Pro Rounded", -apple-system, system-ui, sans-serif';

const mercY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));

export async function renderShareImage(input: ShareInput): Promise<Blob> {
  const { track, summary, data } = input;
  const dark = input.dark ?? false;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const colors = dark
    ? { bg: '#111316', panel: '#1c1f24', text: '#ffffff', soft: '#a1a1a8', piste: '#4a4d55', lift: '#8e8e93', casing: '#000000' }
    : { bg: '#f2f3f5', panel: '#eef0f3', text: '#1c1c1e', soft: '#5c5c63', piste: '#c3c6cc', lift: '#6e6e73', casing: '#ffffff' };
  const ramp = SPEED_RAMP[dark ? 'dark' : 'light'];

  ctx.fillStyle = colors.bg;
  ctx.fillRect(0, 0, W, H);

  // Kartenausschnitt: Spur mit Rand, Seitenverhältnis des Feldes
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  for (let i = 0; i < track.lon.length; i++) {
    w = Math.min(w, track.lon[i]!);
    e = Math.max(e, track.lon[i]!);
    s = Math.min(s, track.lat[i]!);
    n = Math.max(n, track.lat[i]!);
  }
  if (!Number.isFinite(w)) [w, s, e, n] = data?.file.bbox ?? [10.2, 47.3, 10.4, 47.45];
  const x0 = w, x1 = e, y0 = mercY(s), y1 = mercY(n);
  const spanX = (x1 - x0) * (Math.PI / 180);
  const spanY = y1 - y0;
  const scale = Math.min((MAP.w * 0.84) / Math.max(spanX, 1e-6), (MAP.h * 0.84) / Math.max(spanY, 1e-6));
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const px = (lon: number) => MAP.x + MAP.w / 2 + (lon - cx) * (Math.PI / 180) * scale;
  const py = (lat: number) => MAP.y + MAP.h / 2 - (mercY(lat) - cy) * scale;
  const unLon = (x: number) => cx + ((x - MAP.x - MAP.w / 2) / scale) * (180 / Math.PI);
  const unLat = (y: number) => (Math.atan(Math.sinh(cy - (y - MAP.y - MAP.h / 2) / scale)) * 180) / Math.PI;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(MAP.x, MAP.y, MAP.w, MAP.h, MAP.r);
  ctx.clip();
  ctx.fillStyle = colors.panel;
  ctx.fillRect(MAP.x, MAP.y, MAP.w, MAP.h);

  // Schummerung (Licht von Nordwesten) in einem Drittel der Auflösung
  if (data) {
    const sw = Math.round(MAP.w / 3);
    const sh = Math.round(MAP.h / 3);
    const img = new ImageData(sw, sh);
    const metersPerPx = (MAP.w / sw / scale) * 6_371_000 * Math.cos(((s + n) / 2) * (Math.PI / 180));
    const zen = (45 * Math.PI) / 180;
    const az = (315 * Math.PI) / 180;
    for (let j = 0; j < sh; j++) {
      for (let i = 0; i < sw; i++) {
        const X = MAP.x + (i + 0.5) * (MAP.w / sw);
        const Y = MAP.y + (j + 0.5) * (MAP.h / sh);
        const lon = unLon(X);
        const lat = unLat(Y);
        const dLon = unLon(X + MAP.w / sw) - lon;
        const dLat = unLat(Y + MAP.h / sh) - lat;
        const zx = (data.dem.atClamped(lon + dLon, lat) - data.dem.atClamped(lon - dLon, lat)) / (2 * metersPerPx);
        const zy = (data.dem.atClamped(lon, lat - dLat) - data.dem.atClamped(lon, lat + dLat)) / (2 * metersPerPx);
        const slope = Math.atan(Math.hypot(zx, zy));
        const aspect = Math.atan2(zy, -zx);
        const shade = Math.max(0, Math.cos(zen) * Math.cos(slope) + Math.sin(zen) * Math.sin(slope) * Math.cos(az - aspect));
        const k = (j * sw + i) * 4;
        if (dark) {
          const v = 18 + shade * 46;
          img.data[k] = v;
          img.data[k + 1] = v + 3;
          img.data[k + 2] = v + 8;
        } else {
          const v = 150 + shade * 105;
          img.data[k] = v - 8;
          img.data[k + 1] = v - 3;
          img.data[k + 2] = Math.min(255, v + 6);
        }
        img.data[k + 3] = 255;
      }
    }
    const tmp = document.createElement('canvas');
    tmp.width = sw;
    tmp.height = sh;
    tmp.getContext('2d')!.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(tmp, MAP.x, MAP.y, MAP.w, MAP.h);

    // Pisten und Lifte als ruhiger Hintergrund
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = colors.piste;
    ctx.lineWidth = 3;
    for (const p of data.file.pistes) {
      ctx.beginPath();
      p.coords.forEach(([lon, lat], k) => (k ? ctx.lineTo(px(lon), py(lat)) : ctx.moveTo(px(lon), py(lat))));
      ctx.stroke();
    }
    ctx.strokeStyle = colors.lift;
    ctx.lineWidth = 2;
    for (const l of data.file.lifts) {
      ctx.beginPath();
      l.coords.forEach(([lon, lat], k) => (k ? ctx.lineTo(px(lon), py(lat)) : ctx.moveTo(px(lon), py(lat))));
      ctx.stroke();
    }
  }

  // Spur: erst Kontur, dann Tempostufen
  const segments = (pass: 'casing' | 'color') => {
    for (let i = 1; i < track.t.length; i++) {
      const a = track.act[i];
      if (a === 'gap') continue;
      const isRun = a === 'downhill';
      if (pass === 'casing' && !isRun) continue;
      ctx.beginPath();
      ctx.moveTo(px(track.lon[i - 1]!), py(track.lat[i - 1]!));
      ctx.lineTo(px(track.lon[i]!), py(track.lat[i]!));
      if (pass === 'casing') {
        ctx.strokeStyle = colors.casing;
        ctx.lineWidth = 12;
        ctx.setLineDash([]);
      } else if (isRun) {
        ctx.strokeStyle = ramp[speedBin(track.speed[i]! * 3.6)]!;
        ctx.lineWidth = 7;
        ctx.setLineDash([]);
      } else if (a === 'lift') {
        ctx.strokeStyle = colors.lift;
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 8]);
      } else continue;
      ctx.stroke();
    }
    ctx.setLineDash([]);
  };
  segments('casing');
  segments('color');

  const mi = summary.maxSpeedIdx;
  if (mi !== undefined && mi < track.t.length) {
    const X = px(track.lon[mi]!);
    const Y = py(track.lat[mi]!);
    ctx.fillStyle = ramp[4];
    ctx.strokeStyle = colors.casing;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(X, Y, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    const label = formatKmh(summary.maxSpeedKmh);
    ctx.font = `700 34px ${ROUNDED}`;
    const tw = ctx.measureText(label).width;
    const bx = Math.min(MAP.x + MAP.w - tw - 40, Math.max(MAP.x + 12, X - tw / 2 - 14));
    const by = Math.max(MAP.y + 12, Y - 74);
    ctx.fillStyle = colors.casing;
    ctx.beginPath();
    ctx.roundRect(bx, by, tw + 28, 50, 25);
    ctx.fill();
    ctx.fillStyle = colors.text;
    ctx.textBaseline = 'middle';
    ctx.fillText(label, bx + 14, by + 26);
  }
  ctx.restore();

  // Text
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = colors.text;
  ctx.font = `700 58px ${FONT}`;
  ctx.fillText(input.areaName, 60, 920, 960);
  ctx.fillStyle = colors.soft;
  ctx.font = `400 32px ${FONT}`;
  ctx.fillText(input.dateLabel, 60, 966, 960);

  const stats: [string, string][] = [
    [formatNumber(summary.runs), 'Abfahrten'],
    [formatMeters(summary.verticalDownM), 'Höhenmeter'],
    [formatKmh(summary.maxSpeedKmh), 'Max-Tempo'],
    [formatKm(summary.distanceKm), 'Strecke'],
  ];
  stats.forEach(([v, l], k) => {
    const x = 60 + (k % 2) * 490;
    const y = 1070 + Math.floor(k / 2) * 130;
    ctx.fillStyle = colors.text;
    ctx.font = `700 68px ${ROUNDED}`;
    ctx.fillText(v.replace(/\u00a0/g, ' '), x, y, 460);
    ctx.fillStyle = colors.soft;
    ctx.font = `500 28px ${FONT}`;
    ctx.fillText(l, x, y + 40);
  });

  ctx.fillStyle = colors.text;
  ctx.font = `700 26px ${FONT}`;
  ctx.fillText('Gipfelform', 60, H - 44);
  ctx.fillStyle = colors.soft;
  ctx.font = `400 19px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText('Karte: © OpenStreetMap-Mitwirkende · Höhen: Copernicus DEM', W - 60, H - 46);
  ctx.textAlign = 'left';

  return new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error('Bild konnte nicht erstellt werden'))), 'image/png'));
}

/** Datei teilen (iOS-Teilen-Menü) oder herunterladen, wo Teilen nicht geht. */
export async function shareFile(file: File, title: string): Promise<void> {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
    } catch {
      /* abgebrochen */
    }
    return;
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/**
 * Optionale Berg-Wettervorhersage je Skigebiet von Open-Meteo (kostenlos,
 * ohne Konto oder Schlüssel; CC BY 4.0). Gesendet werden nur die festen
 * Koordinaten der Gebiete – nie dein Standort. Das Ergebnis wird lokal
 * gespeichert und ist offline weiter sichtbar (mit Zeitstempel).
 */
import { useEffect, useState } from 'react';
import { getSetting, isPreview, setSetting } from '../../core/db';

export interface DayForecast {
  date: string;
  code: number;
  tMax: number;
  tMin: number;
  /** Neuschnee in cm. */
  snowCm: number;
  windMax: number;
}

export interface AreaForecast {
  areaId: string;
  fetchedAt: number;
  /** Höhe, für die gerechnet wurde (Bergstation). */
  elevation: number;
  days: DayForecast[];
}

/** Gipfelnahe Punkte der Gebiete (Bergstationen). */
export const FORECAST_POINTS: Record<string, { lat: number; lon: number; elevation: number }> = {
  'fellhorn-kanzelwand': { lat: 47.349, lon: 10.227, elevation: 1770 },
  nebelhorn: { lat: 47.414, lon: 10.347, elevation: 1930 },
};

const KEY = 'ski.weather';
const MAX_AGE_MS = 3 * 3600_000;

/** WMO-Wettercodes → kurzer deutscher Text. */
export function weatherText(code: number): string {
  if (code === 0) return 'Sonnig';
  if (code <= 2) return 'Leicht bewölkt';
  if (code === 3) return 'Bedeckt';
  if (code === 45 || code === 48) return 'Nebel';
  if (code >= 51 && code <= 57) return 'Nieselregen';
  if (code >= 61 && code <= 67) return 'Regen';
  if (code >= 71 && code <= 77) return 'Schneefall';
  if (code >= 80 && code <= 82) return 'Schauer';
  if (code === 85 || code === 86) return 'Schneeschauer';
  if (code >= 95) return 'Gewitter';
  return 'Wechselhaft';
}

export function parseForecast(areaId: string, json: unknown, now: number): AreaForecast {
  const j = json as {
    elevation?: number;
    daily?: { time: string[]; weathercode: number[]; temperature_2m_max: number[]; temperature_2m_min: number[]; snowfall_sum: number[]; windspeed_10m_max: number[] };
  };
  const d = j.daily;
  if (!d?.time?.length) throw new Error('Keine Vorhersage');
  return {
    areaId,
    fetchedAt: now,
    elevation: Math.round(j.elevation ?? FORECAST_POINTS[areaId]?.elevation ?? 0),
    days: d.time.map((date, i) => ({
      date,
      code: d.weathercode[i] ?? 0,
      tMax: Math.round(d.temperature_2m_max[i] ?? 0),
      tMin: Math.round(d.temperature_2m_min[i] ?? 0),
      snowCm: Math.round((d.snowfall_sum[i] ?? 0) * 10) / 10,
      windMax: Math.round(d.windspeed_10m_max[i] ?? 0),
    })),
  };
}

async function fetchArea(areaId: string): Promise<AreaForecast> {
  const p = FORECAST_POINTS[areaId]!;
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${p.lat}&longitude=${p.lon}&elevation=${p.elevation}` +
    '&daily=weathercode,temperature_2m_max,temperature_2m_min,snowfall_sum,windspeed_10m_max&timezone=Europe%2FBerlin&forecast_days=3';
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Open-Meteo ${res.status}`);
  return parseForecast(areaId, await res.json(), Date.now());
}

export async function loadForecasts(force = false): Promise<Record<string, AreaForecast>> {
  const cached = await getSetting<Record<string, AreaForecast>>(KEY, {});
  const stale = Object.keys(FORECAST_POINTS).some((id) => !cached[id] || Date.now() - cached[id].fetchedAt > MAX_AGE_MS);
  if (!force && !stale) return cached;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return cached;
  try {
    const fresh = await Promise.all(Object.keys(FORECAST_POINTS).map(fetchArea));
    const next = { ...cached, ...Object.fromEntries(fresh.map((f) => [f.areaId, f])) };
    await setSetting(KEY, next);
    return next;
  } catch {
    return cached; // offline oder Dienst nicht erreichbar: letzter Stand bleibt
  }
}

/** Vorhersagen, nur wenn in den Einstellungen erlaubt. */
export function useForecasts(enabled: boolean): { data: Record<string, AreaForecast>; refresh: () => void } {
  const [data, setData] = useState<Record<string, AreaForecast>>({});
  const [tick, setTick] = useState(0);
  useEffect(() => {
    // In der Vorschau (Screenshots, Tests) keine echten Anfragen an den Wetterdienst
    if (!enabled || isPreview) return;
    let cancelled = false;
    void loadForecasts(tick > 0).then((d) => {
      if (!cancelled) setData(d);
    });
    return () => {
      cancelled = true;
    };
  }, [enabled, tick]);
  return { data, refresh: () => setTick((t) => t + 1) };
}

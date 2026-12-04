/**
 * Farben der Skikarte. Die Tempo-Skala ist eine einfarbige Ordinalskala
 * (Orange, hell → dunkel), geprüft mit dem Datenvisualisierungs-Validator:
 * hell 2,48:1 am hellen Ende gegen Weiß, dunkel 3,14:1 gegen #1c1c1e.
 * Orange statt Blau, weil Blau auf der Karte schon „leichte Piste“ heißt.
 * Im Dunkelmodus ist die Skala gespiegelt: langsam = dunkel (tritt zurück).
 */
export const SPEED_BINS_KMH = [20, 35, 50, 65] as const;

export const SPEED_RAMP = {
  light: ['#f2894a', '#e8671f', '#c9500f', '#a1400c', '#74300a'],
  dark: ['#b5470f', '#d65a17', '#ee7430', '#f5945a', '#f9b88a'],
} as const;

export const SPEED_LABELS = ['unter 20', '20–35', '35–50', '50–65', 'über 65'];

export function speedBin(kmh: number): number {
  let i = 0;
  while (i < SPEED_BINS_KMH.length && kmh >= SPEED_BINS_KMH[i]!) i++;
  return i;
}

/** Pistenfarben nach europäischer Konvention. */
export const PISTE_COLORS = {
  light: { easy: '#1f6fd1', intermediate: '#d1242f', advanced: '#1c1c1e', freeride: '#e08a00' },
  dark: { easy: '#4c94f0', intermediate: '#f0505a', advanced: '#e5e5ea', freeride: '#f0a030' },
} as const;

export type Scheme = 'light' | 'dark';

export const currentScheme = (): Scheme =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';

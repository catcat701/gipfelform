import type { ProfileInput } from '../../core/store';

export type ProfileErrors = Partial<Record<'age' | 'heightCm' | 'weightKg', string>>;

/** Prüft die Körperdaten. Meldungen sagen, was passt – ohne Vorwurf. */
export function validateBody(p: Pick<ProfileInput, 'age' | 'heightCm' | 'weightKg'>): ProfileErrors {
  const errors: ProfileErrors = {};
  if (!Number.isFinite(p.age) || p.age < 14 || p.age > 99) errors.age = 'Alter zwischen 14 und 99 Jahren';
  if (!Number.isFinite(p.heightCm) || p.heightCm < 120 || p.heightCm > 230) errors.heightCm = 'Größe zwischen 120 und 230 cm';
  if (!Number.isFinite(p.weightKg) || p.weightKg < 30 || p.weightKg > 250) errors.weightKg = 'Gewicht zwischen 30 und 250 kg';
  return errors;
}

export const isValidBody = (p: Pick<ProfileInput, 'age' | 'heightCm' | 'weightKg'>) => Object.keys(validateBody(p)).length === 0;

/** Tempo-Optionen je Ziel (in % Körpergewicht pro Woche). */
export function rateOptions(goal: ProfileInput['goal']): { value: number; label: string }[] {
  switch (goal) {
    case 'gain':
      return [
        { value: 0.25, label: 'Langsam (+0,25 %)' },
        { value: 0.5, label: 'Zügig (+0,5 %)' },
      ];
    case 'lose_slow':
    case 'lose_moderate':
      return [
        { value: 0.25, label: '−0,25 %' },
        { value: 0.5, label: '−0,5 %' },
        { value: 0.75, label: '−0,75 %' },
      ];
    default:
      return [];
  }
}

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PHOTO_LABELS } from './photoLabels';
import { alternatives, classify, suggest, type LabelBank } from './recognize';

const meta = JSON.parse(readFileSync(new URL('../../../../public/models/food-labels.json', import.meta.url), 'utf8')) as { dims: number; labels: string[] };
const raw = readFileSync(new URL('../../../../public/models/food-labels.bin', import.meta.url));
const vectors = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
const byCode = new Map(PHOTO_LABELS.map((l) => [l.code, l]));
const bank: LabelBank = { dims: meta.dims, vectors, labels: meta.labels.map((c) => byCode.get(c)!) };
const row = (code: string) => {
  const i = bank.labels.findIndex((l) => l.code === code);
  return vectors.slice(i * bank.dims, (i + 1) * bank.dims);
};

describe('Foto-Erkennung (Logik)', () => {
  it('Merkmale sind vorhanden und normiert', () => {
    expect(bank.labels).toHaveLength(PHOTO_LABELS.length);
    const v = row('F503100');
    expect(Math.hypot(...v)).toBeCloseTo(1, 4);
  });

  it('erkennt eine Klasse anhand ihres eigenen Text-Merkmals', () => {
    const probs = classify(row('F503100'), bank);
    const best = probs.indexOf(Math.max(...probs));
    expect(bank.labels[best]!.name).toBe('Banane');
    expect(probs.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
  });

  it('mehrere Dinge: Gesamtbild plus eindeutige Ausschnitte', () => {
    const mix = row('C352032').map((x, i) => (x + row('Y562032')[i]!) / 2);
    const s = suggest(classify(mix, bank), [classify(row('G312132'), bank)], bank);
    const names = s.map((x) => x.label?.name);
    expect(names).toContain('Reis');
    expect(names).toContain('Hähnchenbrust');
    expect(names).toContain('Brokkoli');
  });

  it('frühere Bestätigungen auf ähnlichen Fotos werden vorgeschlagen', () => {
    const photo = row('X711412');
    const s = suggest(classify(photo, bank), [], bank, photo, [{ foodKey: 'custom:7', embedding: photo }]);
    expect(s.some((x) => x.foodKey === 'custom:7' && x.remembered)).toBe(true);
  });

  it('Alternativen schließen bereits Gewähltes aus', () => {
    const probs = classify(row('X912033'), bank);
    const alts = alternatives(probs, bank, new Set(['bls:X912033']));
    expect(alts.some((l) => l.code === 'X912033')).toBe(false);
    expect(alts).toHaveLength(8);
  });
});

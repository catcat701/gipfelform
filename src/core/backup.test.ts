import { beforeEach, describe, expect, it } from 'vitest';
import { db } from './db';
import { deleteAllData, exportBackup, foodCsv, importBackup, parseBackup, skiCsv, toCsv } from './backup';

beforeEach(async () => {
  await deleteAllData();
});

describe('JSON-Backup', () => {
  it('Export und Import ergeben dieselben Daten – auch Fotos und Zahlenfelder', async () => {
    await db.weights.add({ date: '2027-01-10', kg: 72.4, at: 1 });
    await db.foodEntries.add({ date: '2027-01-10', meal: 'Mittag', name: 'Reis; gekocht', grams: 150, kcal: 195, proteinG: 4, carbsG: 42, fatG: 0.5, at: 2 });
    await db.photos.add({ date: '2027-01-10', blob: new Blob([new Uint8Array([1, 2, 3, 250])], { type: 'image/jpeg' }), thumb: 'data:,', at: 3 });
    await db.settings.put({ key: 'x', value: { a: new Float32Array([0.5, 0.25]) } });

    const { json, rows } = await exportBackup({ photos: true });
    expect(rows).toBe(4);
    await deleteAllData();
    expect(await db.weights.count()).toBe(0);

    const n = await importBackup(parseBackup(json));
    expect(n).toBe(4);
    expect((await db.weights.toArray())[0]).toMatchObject({ kg: 72.4 });
    const photo = (await db.photos.toArray())[0]!;
    expect(photo.blob.type).toBe('image/jpeg');
    expect([...new Uint8Array(await photo.blob.arrayBuffer())]).toEqual([1, 2, 3, 250]);
    const s = (await db.settings.get('x'))!.value as { a: Float32Array };
    expect(s.a).toBeInstanceOf(Float32Array);
    expect([...s.a]).toEqual([0.5, 0.25]);
  });

  it('ohne Fotos: Fotos bleiben beim Einspielen unangetastet', async () => {
    await db.photos.add({ date: '2027-01-10', blob: new Blob(['x']), thumb: '', at: 1 });
    const { json } = await exportBackup();
    expect(JSON.parse(json).tables.photos).toBeUndefined();
    await importBackup(parseBackup(json));
    expect(await db.photos.count()).toBe(1);
  });

  it('lehnt fremde oder kaputte Dateien verständlich ab', () => {
    expect(() => parseBackup('kein json')).toThrow(/kein gültiges Backup/);
    expect(() => parseBackup('{"app":"andere"}')).toThrow(/kein Gipfelform-Backup/);
    expect(() => parseBackup('{"app":"gipfelform","format":99,"tables":{}}')).toThrow(/neueren App-Version/);
    expect(() => parseBackup('{"app":"gipfelform","format":1,"tables":{"hacker":[]}}')).toThrow(/Unbekannter Bereich/);
  });
});

describe('CSV', () => {
  it('setzt Semikolon, Dezimalkomma, BOM und maskiert Sonderzeichen', () => {
    const csv = toCsv(['A', 'B'], [['x;y', 'Er sagte "hallo"'], [1.5, undefined]]);
    expect(csv.startsWith('﻿A;B\r\n')).toBe(true);
    expect(csv).toContain('"x;y";"Er sagte ""hallo"""');
    expect(csv).toContain('1.5;');
  });
  it('Ernährung und Skitage als Tabellen', async () => {
    await db.foodEntries.add({ date: '2027-01-10', meal: 'Abend', name: 'Käsespätzle', grams: 450, kcal: 890, proteinG: 34.5, carbsG: 86, fatG: 44, at: Date.UTC(2027, 0, 10, 18) });
    const food = await foodCsv();
    expect(food).toContain('2027-01-10');
    expect(food).toContain('Käsespätzle;450;890;34,5');
    await db.skiDays.add({
      date: '2027-01-11', areaId: 'nebelhorn', distanceKm: 40.25, pisteKm: 35, verticalDownM: 6000, verticalUpM: 6000, runs: 12, lifts: 12, maxSpeedKmh: 71.4,
      avgDownhillKmh: 30, activeMin: 200, timeMin: { downhill: 90, lift: 110, break: 40, queue: 10, walk: 5 }, highestM: 2200, longestRunM: 3000,
      fastestRunKmh: 40, steepestPct: 50, extraKcal: 512.4,
    });
    expect(await skiCsv()).toContain('2027-01-11;Nebelhorn;12;12;6000;40,3;35;71;30;90;110;40;512');
  });
});

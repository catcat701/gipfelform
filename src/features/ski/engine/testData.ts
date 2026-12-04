/** Nur für Tests: Skidaten direkt aus public/data/ski lesen (ohne fetch). */
import { readFileSync } from 'node:fs';
import { Dem } from './dem';
import { SkiData, type SkiDataFile } from './skiData';

let cached: SkiData | undefined;

export function loadSkiDataSync(): SkiData {
  if (cached) return cached;
  const dir = new URL('../../../../public/data/ski/', import.meta.url);
  const file = JSON.parse(readFileSync(new URL('oberstdorf.json', dir), 'utf8')) as SkiDataFile;
  const buf = readFileSync(new URL(file.dem.file, dir));
  const dem = new Uint16Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  cached = new SkiData(file, new Dem(file.dem, dem));
  return cached;
}

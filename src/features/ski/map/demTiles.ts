/**
 * Höhenkacheln für die Kartenschummerung – direkt im Gerät aus dem
 * mitgelieferten Höhenmodell erzeugt (Terrarium-Kodierung), ohne Kachelserver.
 */
import type * as maplibregl from 'maplibre-gl';
import type { Dem } from '../engine/dem';

export const DEM_PROTOCOL = 'gfdem';
const SIZE = 256;

function tileLonLat(z: number, x: number, y: number, px: number, py: number): [number, number] {
  const n = 2 ** z;
  const lon = ((x + px / SIZE) / n) * 360 - 180;
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + py / SIZE)) / n))) * 180) / Math.PI;
  return [lon, lat];
}

async function encodePng(img: ImageData): Promise<ArrayBuffer> {
  if (typeof OffscreenCanvas !== 'undefined') {
    const c = new OffscreenCanvas(img.width, img.height);
    c.getContext('2d')!.putImageData(img, 0, 0);
    return (await c.convertToBlob({ type: 'image/png' })).arrayBuffer();
  }
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  c.getContext('2d')!.putImageData(img, 0, 0);
  const blob = await new Promise<Blob>((ok, fail) => c.toBlob((b) => (b ? ok(b) : fail(new Error('PNG'))), 'image/png'));
  return blob.arrayBuffer();
}

/** Eine Terrarium-Kachel (R·256 + G + B/256 − 32768 = Höhe in m). */
export function demTile(dem: Dem, z: number, x: number, y: number): ImageData {
  const img = new ImageData(SIZE, SIZE);
  const d = img.data;
  for (let py = 0; py < SIZE; py++) {
    for (let px = 0; px < SIZE; px++) {
      const [lon, lat] = tileLonLat(z, x, y, px + 0.5, py + 0.5);
      const v = dem.atClamped(lon, lat) + 32768;
      const i = (py * SIZE + px) * 4;
      d[i] = Math.floor(v / 256);
      d[i + 1] = Math.floor(v) % 256;
      d[i + 2] = Math.floor((v - Math.floor(v)) * 256);
      d[i + 3] = 255;
    }
  }
  return img;
}

let registered = false;

export function registerDemProtocol(lib: typeof maplibregl, dem: Dem): void {
  if (registered) return;
  registered = true;
  lib.addProtocol(DEM_PROTOCOL, async (params: { url: string }) => {
    const m = /(\d+)\/(\d+)\/(\d+)/.exec(params.url);
    if (!m) throw new Error('Kachel?');
    const data = await encodePng(demTile(dem, Number(m[1]), Number(m[2]), Number(m[3])));
    return { data };
  });
}

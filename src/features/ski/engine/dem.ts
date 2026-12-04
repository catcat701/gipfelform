/**
 * Höhenmodell (Copernicus DEM GLO-30, ca. 30 m Raster) als kompaktes Gitter:
 * Uint16 in 0,1-m-Schritten, Pixelmitten auf ganzen Bogensekunden.
 * GPS-Höhen schwanken um ±10–20 m – die Höhe aus dem Modell an der
 * geglätteten Position ist für Höhenmeter und Steilheit viel genauer.
 */
export interface DemMeta {
  /** Länge/Breite der Mitte des Pixels oben links. */
  west: number;
  north: number;
  /** Rasterweite in Grad. */
  step: number;
  width: number;
  height: number;
  /** Meter je Zählwert (0,1). */
  scale: number;
}

export class Dem {
  constructor(
    readonly meta: DemMeta,
    private readonly data: Uint16Array,
  ) {
    if (data.length !== meta.width * meta.height) throw new Error('Höhenmodell hat die falsche Größe');
  }

  /** Höhe in m (bilinear), oder undefined außerhalb des Modells. */
  at(lon: number, lat: number): number | undefined {
    const { west, north, step, width, height, scale } = this.meta;
    const fx = (lon - west) / step;
    const fy = (north - lat) / step;
    if (fx < 0 || fy < 0 || fx > width - 1 || fy > height - 1) return undefined;
    const ix = Math.min(width - 2, Math.floor(fx));
    const iy = Math.min(height - 2, Math.floor(fy));
    const tx = fx - ix;
    const ty = fy - iy;
    const i = iy * width + ix;
    const d = this.data;
    const v00 = d[i]!;
    const v10 = d[i + 1]!;
    const v01 = d[i + width]!;
    const v11 = d[i + width + 1]!;
    if (!v00 || !v10 || !v01 || !v11) return undefined;
    return (v00 * (1 - tx) * (1 - ty) + v10 * tx * (1 - ty) + v01 * (1 - tx) * ty + v11 * tx * ty) * scale;
  }

  contains(lon: number, lat: number): boolean {
    return this.at(lon, lat) !== undefined;
  }

  /** Wie `at`, aber außerhalb des Modells der nächste Randwert (für Schummerung ohne harte Kanten). */
  atClamped(lon: number, lat: number): number {
    const { west, north, step, width, height } = this.meta;
    const cl = Math.min(west + (width - 1) * step, Math.max(west, lon));
    const ca = Math.max(north - (height - 1) * step, Math.min(north, lat));
    return this.at(cl, ca) ?? 0;
  }
}

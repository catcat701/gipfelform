/**
 * Offline-Skidaten (Pisten, Lifte, Gebiete, Höhenmodell). Erzeugt von
 * scripts/build-ski-data.mjs aus OpenStreetMap (© OpenStreetMap-Mitwirkende,
 * ODbL) und dem Copernicus DEM GLO-30. Liegen in public/data/ski/ und werden
 * nach dem ersten Laden offline gespeichert.
 */
import type { Difficulty } from '../types';
import { Dem, type DemMeta } from './dem';
import { Projector, type XY } from './geo';

export type LonLat = [number, number];

export interface SkiAreaData {
  id: string;
  name: string;
  region: string;
  bbox: [number, number, number, number];
  polygon: LonLat[];
}

export type LiftType = 'cable_car' | 'gondola' | 'mixed_lift' | 'chair_lift' | 'drag_lift' | 't-bar' | 'j-bar' | 'platter' | 'rope_tow' | 'magic_carpet';

export interface LiftData {
  id: string;
  area: string;
  name: string;
  /** Sektionen derselben Bahn (eine Fahrt über alle Sektionen = eine Liftfahrt). */
  group?: string;
  ref?: string;
  type: LiftType;
  occupancy?: number;
  /** Typische Fahrgeschwindigkeit in m/s. */
  speed: number;
  lengthM: number;
  bottomEle: number;
  topEle: number;
  bottomStation?: string;
  topStation?: string;
  /** Von der Tal- zur Bergstation. */
  coords: LonLat[];
}

export interface PisteData {
  id: string;
  area: string;
  name?: string;
  ref?: string;
  difficulty: Difficulty;
  grooming?: string;
  /** Logische Piste (Nummer bzw. Name), siehe pisteGroups. */
  group: string;
  lengthM: number;
  topEle: number;
  bottomEle: number;
  /** Bergab. */
  coords: LonLat[];
}

export interface PisteGroup {
  id: string;
  area: string;
  name?: string;
  ref?: string;
  difficulty: Difficulty;
  lengthM: number;
  topEle: number;
  bottomEle: number;
  ways: string[];
}

export interface HutData {
  name: string;
  pos: LonLat;
  ele: number;
}

/** Beispielroute (für Vorschau und Tests): Bergstation → Pisten → Talstation. */
export interface RouteData {
  from: string;
  to: string;
  /** [Pistenweg-ID, von Index, bis Index] */
  slices: [string, number, number][];
  lengthM: number;
  dropM: number;
}

export interface SkiDataFile {
  version: number;
  osmTimestamp: string;
  attribution: string;
  bbox: [number, number, number, number];
  dem: DemMeta & { file: string };
  areas: SkiAreaData[];
  lifts: LiftData[];
  pistes: PisteData[];
  pisteGroups: PisteGroup[];
  huts: HutData[];
  routes: RouteData[];
}

/** Lift in lokalen Metern, für schnelle Abstandsrechnung. */
export interface LiftGeom {
  lift: LiftData;
  xy: XY[];
  /** Laufende Länge ab Talstation je Stützpunkt. */
  cum: number[];
}

export interface PisteGeom {
  piste: PisteData;
  xy: XY[];
  cum: number[];
}

/** Aufbereitete Skidaten mit Projektion, Höhenmodell und Geometrien in Metern. */
export class SkiData {
  readonly proj: Projector;
  readonly liftGeoms: LiftGeom[];
  readonly pisteGeoms: PisteGeom[];
  readonly groupById: Map<string, PisteGroup>;
  readonly liftById: Map<string, LiftData>;
  readonly pisteById: Map<string, PisteData>;

  constructor(
    readonly file: SkiDataFile,
    readonly dem: Dem,
  ) {
    const [w, s, e, n] = file.bbox;
    this.proj = new Projector((s + n) / 2, (w + e) / 2);
    const geom = <T extends { coords: LonLat[] }>(item: T) => {
      const xy = item.coords.map(([lon, lat]) => this.proj.toXY(lon, lat));
      const cum = [0];
      for (let i = 1; i < xy.length; i++) cum.push(cum[i - 1]! + Math.hypot(xy[i]![0] - xy[i - 1]![0], xy[i]![1] - xy[i - 1]![1]));
      return { xy, cum };
    };
    this.liftGeoms = file.lifts.map((lift) => ({ lift, ...geom(lift) }));
    this.pisteGeoms = file.pistes.map((piste) => ({ piste, ...geom(piste) }));
    this.groupById = new Map(file.pisteGroups.map((g) => [g.id, g]));
    this.liftById = new Map(file.lifts.map((l) => [l.id, l]));
    this.pisteById = new Map(file.pistes.map((p) => [p.id, p]));
  }

  area(id: string): SkiAreaData | undefined {
    return this.file.areas.find((a) => a.id === id);
  }
}

let loading: Promise<SkiData> | null = null;

/** Lädt die Skidaten einmal (danach aus dem Offline-Speicher). */
export function loadSkiData(): Promise<SkiData> {
  loading ??= (async () => {
    const base = `${import.meta.env.BASE_URL}data/ski/`;
    const res = await fetch(`${base}oberstdorf.json`);
    if (!res.ok) throw new Error('Skidaten nicht gefunden');
    const file = (await res.json()) as SkiDataFile;
    const demRes = await fetch(`${base}${file.dem.file}`);
    if (!demRes.ok) throw new Error('Höhenmodell nicht gefunden');
    return new SkiData(file, new Dem(file.dem, new Uint16Array(await demRes.arrayBuffer())));
  })();
  loading.catch(() => (loading = null));
  return loading;
}

/**
 * Kartenstil der Offline-Skikarte: eigene Grundkarte (Wald, Fels, Wasser,
 * Orte, Straßen aus OSM), Schummerung aus dem Höhenmodell, Pisten in
 * Schwierigkeitsfarben, Lifte, Beschriftung mit der Systemschrift.
 * Alles liegt in der App – keine Kachel- oder Schriftserver.
 */
import type { FeatureCollection } from 'geojson';
import type { ExpressionSpecification, LayerSpecification, StyleSpecification } from 'maplibre-gl';
import type { SkiData } from '../engine/skiData';
import { DEM_PROTOCOL } from './demTiles';
import { PISTE_COLORS, type Scheme } from './mapColors';

const BASE = import.meta.env.BASE_URL;

const PALETTE = {
  light: {
    bg: '#f3f4f6',
    forest: '#dce6d8',
    rock: '#e5e2de',
    scree: '#eceae6',
    town: '#ebe5dd',
    water: '#b7d3ea',
    river: '#8fbde0',
    roadMajor: '#bfc2c8',
    roadMinor: '#d2d4d9',
    lift: '#3a3a3c',
    text: '#1c1c1e',
    textSoft: '#4a4a4f',
    halo: 'rgba(255,255,255,0.92)',
    shadow: '#4d5d73',
    highlight: '#ffffff',
    accent: '#7d8da3',
  },
  dark: {
    bg: '#17191c',
    forest: '#1f2a23',
    rock: '#26262a',
    scree: '#2a2a2e',
    town: '#2a2724',
    water: '#1d3850',
    river: '#2c5f88',
    roadMajor: '#4a4b50',
    roadMinor: '#3a3b40',
    lift: '#d1d1d6',
    text: '#f2f2f7',
    textSoft: '#c7c7cc',
    halo: 'rgba(0,0,0,0.85)',
    shadow: '#000000',
    highlight: '#4a5160',
    accent: '#2c313a',
  },
} as const;

/** Schwierigkeit → Farbklasse der Karte. */
const DIFF_CLASS: Record<string, 'easy' | 'intermediate' | 'advanced' | 'freeride'> = {
  novice: 'easy',
  easy: 'easy',
  intermediate: 'intermediate',
  advanced: 'advanced',
  expert: 'advanced',
  freeride: 'freeride',
};

export function pistesGeoJSON(data: SkiData, done?: ReadonlySet<string>): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: data.file.pistes.map((p) => ({
      type: 'Feature',
      properties: {
        d: DIFF_CLASS[p.difficulty] ?? 'intermediate',
        ref: p.ref ?? '',
        name: p.name ?? '',
        group: p.group,
        done: done ? (done.has(p.group) ? 1 : 0) : 1,
      },
      geometry: { type: 'LineString', coordinates: p.coords },
    })),
  };
}

export function liftsGeoJSON(data: SkiData): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: data.file.lifts.map((l) => ({
      type: 'Feature',
      properties: { name: l.name, type: l.type },
      geometry: { type: 'LineString', coordinates: l.coords },
    })),
  };
}

export function hutsGeoJSON(data: SkiData): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: data.file.huts
      .filter((h) => h.ele > 1000)
      .map((h) => ({ type: 'Feature', properties: { name: h.name }, geometry: { type: 'Point', coordinates: h.pos } })),
  };
}

export interface StyleOptions {
  scheme: Scheme;
  /** Pisten zurücknehmen, wenn eine Spur im Vordergrund steht. */
  pistes: 'normal' | 'recessive' | 'checklist';
  /** System-Schrift für Beschriftungen (Glyphen werden lokal gezeichnet). */
  font?: string;
}

const kind = (k: string): ExpressionSpecification => ['==', ['get', 'k'], k];

export function buildStyle(data: SkiData, opts: StyleOptions): StyleSpecification {
  const c = PALETTE[opts.scheme];
  const pc = PISTE_COLORS[opts.scheme];
  // Systemschrift, lokal gezeichnet (keine Schriftdateien nötig). Ein Schnitt
  // genügt – Hierarchie über Größe und Farbe.
  const font = [opts.font ?? 'system-ui'];
  const fontBold = font;
  const [w, s, e, n] = data.file.bbox;
  const pisteOpacity: ExpressionSpecification | number =
    opts.pistes === 'recessive' ? 0.35 : opts.pistes === 'checklist' ? ['case', ['==', ['get', 'done'], 1], 1, 0.3] : 0.95;

  const layers: LayerSpecification[] = [
    { id: 'bg', type: 'background', paint: { 'background-color': c.bg } },
    { id: 'forest', type: 'fill', source: 'base', filter: kind('forest'), paint: { 'fill-color': c.forest } },
    { id: 'rock', type: 'fill', source: 'base', filter: kind('rock'), paint: { 'fill-color': c.rock } },
    { id: 'scree', type: 'fill', source: 'base', filter: kind('scree'), paint: { 'fill-color': c.scree } },
    { id: 'town', type: 'fill', source: 'base', filter: kind('town'), paint: { 'fill-color': c.town } },
    { id: 'water', type: 'fill', source: 'base', filter: kind('water'), paint: { 'fill-color': c.water } },
    {
      id: 'hillshade',
      type: 'hillshade',
      source: 'dem',
      paint: {
        'hillshade-exaggeration': opts.scheme === 'dark' ? 0.45 : 0.38,
        'hillshade-shadow-color': c.shadow,
        'hillshade-highlight-color': c.highlight,
        'hillshade-accent-color': c.accent,
      },
    },
    {
      id: 'river',
      type: 'line',
      source: 'base',
      filter: ['any', kind('river'), kind('stream')],
      paint: { 'line-color': c.river, 'line-width': ['interpolate', ['linear'], ['zoom'], 11, ['case', kind('river'), 1.4, 0.6], 16, ['case', kind('river'), 4, 1.6]] },
    },
    {
      id: 'road-minor',
      type: 'line',
      source: 'base',
      filter: kind('road-minor'),
      minzoom: 12,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': c.roadMinor, 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.5, 16, 2.5] },
    },
    {
      id: 'road-major',
      type: 'line',
      source: 'base',
      filter: kind('road-major'),
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': c.roadMajor, 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 0.8, 16, 4] },
    },
    {
      id: 'piste',
      type: 'line',
      source: 'pistes',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': ['match', ['get', 'd'], 'easy', pc.easy, 'intermediate', pc.intermediate, 'advanced', pc.advanced, pc.freeride],
        'line-width': ['interpolate', ['linear'], ['zoom'], 11, 1.2, 14, 2.6, 16, 4.5],
        'line-opacity': pisteOpacity,
        'line-dasharray': ['case', ['==', ['get', 'd'], 'freeride'], ['literal', [2, 1.5]], ['literal', [1, 0]]],
      },
    },
    {
      id: 'lift',
      type: 'line',
      source: 'lifts',
      paint: {
        'line-color': c.lift,
        'line-width': ['interpolate', ['linear'], ['zoom'], 11, 0.8, 16, 2],
        'line-opacity': opts.pistes === 'recessive' ? 0.6 : 1,
      },
    },
    {
      id: 'lift-label',
      type: 'symbol',
      source: 'lifts',
      minzoom: 13,
      layout: {
        'symbol-placement': 'line',
        'text-field': ['get', 'name'],
        'text-font': font,
        'text-size': 11.5,
        'text-max-angle': 30,
        'symbol-spacing': 400,
      },
      paint: { 'text-color': c.text, 'text-halo-color': c.halo, 'text-halo-width': 1.6 },
    },
    {
      id: 'piste-ref',
      type: 'symbol',
      source: 'pistes',
      minzoom: 13.5,
      filter: ['!=', ['get', 'ref'], ''],
      layout: {
        'symbol-placement': 'line-center',
        'text-field': ['get', 'ref'],
        'text-font': fontBold,
        'text-size': 11.5,
      },
      paint: {
        'text-color': '#ffffff',
        'text-halo-color': ['match', ['get', 'd'], 'easy', pc.easy, 'intermediate', pc.intermediate, 'advanced', opts.scheme === 'dark' ? '#3a3a3c' : pc.advanced, pc.freeride],
        'text-halo-width': 3,
        'text-opacity': opts.pistes === 'recessive' ? 0.5 : 1,
      },
    },
    {
      id: 'hut',
      type: 'symbol',
      source: 'huts',
      minzoom: 14.5,
      layout: { 'text-field': ['get', 'name'], 'text-font': font, 'text-size': 11, 'text-max-width': 8 },
      paint: { 'text-color': c.textSoft, 'text-halo-color': c.halo, 'text-halo-width': 1.4 },
    },
    {
      id: 'peak',
      type: 'symbol',
      source: 'base',
      filter: kind('peak'),
      minzoom: 11.5,
      layout: {
        'text-field': ['format', '▲ ', {}, ['get', 'name'], {}, '\n', {}, ['to-string', ['get', 'ele']], { 'font-scale': 0.85 }],
        'text-font': font,
        'text-size': 11.5,
        'text-anchor': 'top',
        'text-offset': [0, -0.4],
      },
      paint: { 'text-color': c.textSoft, 'text-halo-color': c.halo, 'text-halo-width': 1.4 },
    },
    {
      id: 'place',
      type: 'symbol',
      source: 'base',
      filter: kind('place'),
      layout: {
        'text-field': ['get', 'name'],
        'text-font': fontBold,
        'text-size': ['match', ['get', 'kind'], 'town', 16, 'village', 13.5, 12],
      },
      paint: { 'text-color': c.text, 'text-halo-color': c.halo, 'text-halo-width': 1.8 },
    },
  ];

  return {
    version: 8,
    sources: {
      base: {
        type: 'geojson',
        data: `${BASE}data/ski/basemap.json`,
        attribution: '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap-Mitwirkende</a>',
      },
      dem: {
        type: 'raster-dem',
        tiles: [`${DEM_PROTOCOL}://{z}/{x}/{y}`],
        tileSize: 256,
        encoding: 'terrarium',
        minzoom: 8,
        maxzoom: 13,
        bounds: [w, s, e, n],
        attribution: 'Höhen: Copernicus DEM GLO-30 © DLR e.V. 2010-2014 und © Airbus Defence and Space GmbH 2014-2018',
      },
      pistes: { type: 'geojson', data: pistesGeoJSON(data) },
      lifts: { type: 'geojson', data: liftsGeoJSON(data) },
      huts: { type: 'geojson', data: hutsGeoJSON(data) },
    },
    layers,
  };
}

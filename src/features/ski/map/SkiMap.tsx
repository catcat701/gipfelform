/**
 * Offline-Skikarte (MapLibre). Wird erst geladen, wenn eine Karte gebraucht
 * wird (eigener Code-Teil), und läuft danach vollständig ohne Netz.
 */
import { useEffect, useLayoutEffect, useRef } from 'react';
import * as maplibregl from 'maplibre-gl';
import type { GeoJSONSource, Map as MlMap } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';

import type { ProcessedTrack } from '../engine/analyze';
import type { SkiData } from '../engine/skiData';
import { prefersReducedMotion } from '../../../core/hooks';
import { registerDemProtocol } from './demTiles';
import { heatCap, type HeatPoint } from './heat';
import { currentScheme, SPEED_RAMP, type Scheme } from './mapColors';
import { buildStyle, pistesGeoJSON } from './style';
import { trackBounds, trackFeatures } from './trackGeo';
import './map.css';

maplibregl.setWorkerUrl(workerUrl);

export interface SkiMapProps {
  data: SkiData;
  /** Beschreibung für VoiceOver. */
  label: string;
  interactive?: boolean;
  track?: ProcessedTrack;
  maxSpeedIdx?: number;
  /** Bestätigtes Höchsttempo (km/h) für die Beschriftung am Punkt. */
  maxSpeedKmh?: number;
  /** Auf dieses Gebiet zoomen. */
  areaId?: string;
  /** Pisten-Checkliste: diese Pisten-Gruppen sind gefahren. */
  done?: ReadonlySet<string>;
  /** Heatmap: Durchfahrten je Zelle [lon, lat, Anzahl]. */
  heat?: HeatPoint[];
  /** Wiedergabe: Index des aktuellen Punkts der Spur. */
  replayIdx?: number;
  /** Bei der Wiedergabe der Position folgen. */
  follow?: boolean;
  /** In einer scrollenden Seite: mit zwei Fingern verschieben, ein Finger scrollt die Seite. */
  embedded?: boolean;
  className?: string;
}

const MAX_LABEL = (kmh: number) => `${Math.round(kmh)} km/h`;

function addOverlays(map: MlMap, p: SkiMapProps, scheme: Scheme) {
  const ramp = SPEED_RAMP[scheme];
  const casing = scheme === 'dark' ? '#000000' : '#ffffff';
  if (p.heat?.length) {
    const cap = heatCap(p.heat);
    map.addSource('heat', {
      type: 'geojson',
      data: {
        type: 'FeatureCollection',
        features: p.heat.map(([lon, lat, n]) => ({ type: 'Feature', properties: { w: Math.min(1, n / cap) }, geometry: { type: 'Point', coordinates: [lon, lat] } })),
      },
    });
    map.addLayer({
      id: 'heat',
      type: 'heatmap',
      source: 'heat',
      paint: {
        'heatmap-weight': ['get', 'w'],
        'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 10, 3, 13, 8, 16, 22],
        'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 10, 0.35, 13, 0.6, 16, 1.1],
        'heatmap-color': [
          'interpolate',
          ['linear'],
          ['heatmap-density'],
          0, 'rgba(0,0,0,0)',
          0.12, ramp[0],
          0.35, ramp[1],
          0.6, ramp[2],
          0.8, ramp[3],
          1, ramp[4],
        ],
        'heatmap-opacity': 0.9,
      },
    });
  }
  if (p.track && p.track.t.length > 1) {
    map.addSource('track', { type: 'geojson', data: trackFeatures(p.track) });
    map.addLayer({
      id: 'track-lift',
      type: 'line',
      source: 'track',
      filter: ['==', ['get', 'kind'], 'lift'],
      paint: { 'line-color': scheme === 'dark' ? '#aeaeb2' : '#6e6e73', 'line-width': 2, 'line-dasharray': [2, 2] },
    });
    map.addLayer({
      id: 'track-other',
      type: 'line',
      source: 'track',
      filter: ['==', ['get', 'kind'], 'other'],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': scheme === 'dark' ? '#8e8e93' : '#8e8e93', 'line-width': 1.5 },
    });
    map.addLayer({
      id: 'track-casing',
      type: 'line',
      source: 'track',
      filter: ['==', ['get', 'kind'], 'run'],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': casing, 'line-width': ['interpolate', ['linear'], ['zoom'], 11, 4, 16, 9] },
    });
    map.addLayer({
      id: 'track-run',
      type: 'line',
      source: 'track',
      filter: ['==', ['get', 'kind'], 'run'],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': ['match', ['get', 'bin'], 0, ramp[0], 1, ramp[1], 2, ramp[2], 3, ramp[3], ramp[4]],
        'line-width': ['interpolate', ['linear'], ['zoom'], 11, 2, 16, 5.5],
      },
    });
    const i = p.maxSpeedIdx;
    if (i !== undefined && i < p.track.t.length) {
      map.addSource('max', {
        type: 'geojson',
        data: {
          type: 'Feature',
          properties: { label: MAX_LABEL(p.maxSpeedKmh ?? p.track.speed[i]! * 3.6) },
          geometry: { type: 'Point', coordinates: [p.track.lon[i]!, p.track.lat[i]!] },
        },
      });
      map.addLayer({
        id: 'max',
        type: 'circle',
        source: 'max',
        paint: { 'circle-radius': 7, 'circle-color': ramp[4], 'circle-stroke-color': casing, 'circle-stroke-width': 3 },
      });
      map.addLayer({
        id: 'max-label',
        type: 'symbol',
        source: 'max',
        layout: { 'text-field': ['get', 'label'], 'text-font': ['system-ui'], 'text-size': 13.5, 'text-anchor': 'bottom', 'text-offset': [0, -0.9] },
        paint: { 'text-color': scheme === 'dark' ? '#ffffff' : '#1c1c1e', 'text-halo-color': casing, 'text-halo-width': 2 },
      });
    }
    map.addSource('replay', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({
      id: 'replay',
      type: 'circle',
      source: 'replay',
      paint: { 'circle-radius': 8, 'circle-color': scheme === 'dark' ? '#519ced' : '#1b64be', 'circle-stroke-color': casing, 'circle-stroke-width': 3 },
    });
  }
}

function fitTarget(p: SkiMapProps): [number, number, number, number] {
  const tb = p.track ? trackBounds(p.track) : undefined;
  if (tb) return tb;
  const areaBox = p.areaId ? p.data.area(p.areaId)?.bbox : undefined;
  if (areaBox) return areaBox;
  if (p.heat?.length) {
    const lons = p.heat.map((h) => h[0]);
    const lats = p.heat.map((h) => h[1]);
    return [Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)];
  }
  const area = p.areaId ? p.data.area(p.areaId) : undefined;
  return area?.bbox ?? p.data.file.bbox;
}

export default function SkiMap(props: SkiMapProps) {
  const ref = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  const propsRef = useRef(props);
  useLayoutEffect(() => {
    propsRef.current = props;
  });
  const { data, interactive = false, done } = props;

  useEffect(() => {
    if (!ref.current) return;
    registerDemProtocol(maplibregl, data.dem);
    let scheme = currentScheme();
    const p = propsRef.current;
    const pisteMode = p.track ? 'recessive' : p.done ? 'checklist' : 'normal';
    const [w, s, e, n] = data.file.bbox;
    const map = new maplibregl.Map({
      container: ref.current,
      style: buildStyle(data, { scheme, pistes: pisteMode }),
      bounds: fitTarget(p),
      fitBoundsOptions: { padding: 28, maxZoom: 15.5 },
      maxBounds: [w - 0.05, s - 0.03, e + 0.05, n + 0.03],
      minZoom: 10,
      maxZoom: 17,
      interactive,
      cooperativeGestures: interactive && !!p.embedded,
      locale: {
        'CooperativeGesturesHandler.MobileHelpText': 'Karte mit zwei Fingern bewegen',
        'CooperativeGesturesHandler.WindowsHelpText': 'Strg + Scrollen zum Zoomen',
        'CooperativeGesturesHandler.MacHelpText': '⌘ + Scrollen zum Zoomen',
      },
      // Quellenangabe steht als Text unter bzw. auf der Karte (siehe MapAttribution)
      attributionControl: false,
      pitchWithRotate: false,
      dragRotate: false,
      touchPitch: false,
      localIdeographFontFamily: 'system-ui',
    });
    map.touchZoomRotate.disableRotation();
    mapRef.current = map;
    map.on('style.load', () => addOverlays(map, propsRef.current, scheme));
    // Hell/Dunkel folgt dem iPhone
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const onScheme = () => {
      scheme = currentScheme();
      map.setStyle(buildStyle(data, { scheme, pistes: pisteMode }));
    };
    mq.addEventListener('change', onScheme);
    return () => {
      mq.removeEventListener('change', onScheme);
      map.remove();
      mapRef.current = null;
    };
  }, [data, interactive]);

  // Checkliste aktualisieren, ohne die Karte neu aufzubauen
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !done) return;
    const apply = () => (map.getSource('pistes') as GeoJSONSource | undefined)?.setData(pistesGeoJSON(data, done));
    if (map.isStyleLoaded()) apply();
    else map.once('idle', apply);
  }, [data, done]);

  // Anderes Gebiet gewählt: Ausschnitt anpassen
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !props.areaId || props.track) return;
    const bbox = data.area(props.areaId)?.bbox;
    if (bbox) map.fitBounds(bbox, { padding: 28, duration: prefersReducedMotion() ? 0 : 600 });
  }, [data, props.areaId, props.track]);

  // Wiedergabe-Punkt
  useEffect(() => {
    const map = mapRef.current;
    const t = props.track;
    const i = props.replayIdx;
    if (!map || !t || i === undefined) return;
    const src = map.getSource('replay') as GeoJSONSource | undefined;
    if (!src) return;
    const pos: [number, number] = [t.lon[i]!, t.lat[i]!];
    src.setData({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: pos } });
    if (props.follow) {
      const pt = map.project(pos);
      const { clientWidth: cw, clientHeight: ch } = map.getContainer();
      if (pt.x < cw * 0.15 || pt.x > cw * 0.85 || pt.y < ch * 0.15 || pt.y > ch * 0.85) map.easeTo({ center: pos, duration: 400 });
    }
  }, [props.track, props.replayIdx, props.follow]);

  return <div ref={ref} className={`gf-map ${props.className ?? ''}`} role="img" aria-label={props.label} />;
}

// Baut die Offline-Daten für den Ski-Tracker:
//   public/data/ski/oberstdorf.json  Gebiete, Lifte, Pisten, Hütten, Beispielrouten
//   public/data/ski/dem.bin          Höhenmodell (Copernicus GLO-30, 0,1-m-Schritte)
//   public/data/ski/basemap.json     Grundkarte (Wald, Fels, Wasser, Orte, Straßen)
// Quellen: © OpenStreetMap-Mitwirkende (ODbL) und Copernicus DEM GLO-30
// (© DLR e.V. 2010-2014 und © Airbus Defence and Space GmbH 2014-2018,
// bereitgestellt im Rahmen von COPERNICUS durch die EU und die ESA).
//
// Aufruf: npm run ski-data   (braucht nur beim ersten Mal Internet; Rohdaten
// werden in .cache/ abgelegt und danach wiederverwendet)
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { fromFile } from 'geotiff';

const ROOT = new URL('../', import.meta.url);
const CACHE = new URL('.cache/ski/', ROOT);
const OUT = new URL('public/data/ski/', ROOT);
// overpass-api.de ist aus manchen Netzen gesperrt – der Spiegel liefert dieselben Daten.
const OVERPASS = process.env.OVERPASS_URL ?? 'https://maps.mail.ru/osm/tools/overpass/api/interpreter';
const DEM_URL = 'https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N47_00_E010_00_DEM/Copernicus_DSM_COG_10_N47_00_E010_00_DEM.tif';

/** Kartenausschnitt: beide Skigebiete plus Oberstdorf mit etwas Rand. */
const BBOX = { s: 47.318, w: 10.16, n: 47.436, e: 10.371 };
const BB = `${BBOX.s},${BBOX.w},${BBOX.n},${BBOX.e}`;

const AREAS = [
  { id: 'fellhorn-kanzelwand', name: 'Fellhorn/Kanzelwand', region: 'Oberstdorf · Kleinwalsertal', polygonWay: 476546899, siteRelation: 18841519 },
  { id: 'nebelhorn', name: 'Nebelhorn', region: 'Oberstdorf', polygonWay: 539437472, siteRelation: 18841440 },
];

/** Anzeigenamen und Gruppen (Sektionen derselben Bahn zählen als eine Fahrt). */
const LIFT_NAMES = {
  'Fellhornbahn II Lower': { name: 'Fellhornbahn II (Talsektion)', group: 'Fellhornbahn II' },
  'Fellhornbahn II Upper': { name: 'Fellhornbahn II (Bergsektion)', group: 'Fellhornbahn II' },
  'Nebelhornbahn Sektion I': { name: 'Nebelhornbahn (Sektion I)', group: 'Nebelhornbahn' },
  'Nebelhornbahn Sektion II': { name: 'Nebelhornbahn (Sektion II)', group: 'Nebelhornbahn' },
  'Nebelhornbahn Sektion III': { name: 'Nebelhornbahn (Gipfel)' },
  'NTC Förderband': { name: 'Förderband Seealpe' },
};
const PISTE_NAME_FIXES = { Famielienabfahrt: 'Familienabfahrt', 'Ski-/Abordercross': 'Ski-/Boardercross' };

const LIFT_TYPES = new Set(['cable_car', 'gondola', 'mixed_lift', 'chair_lift', 'drag_lift', 't-bar', 'j-bar', 'platter', 'rope_tow', 'magic_carpet']);
/** Typische Fahrgeschwindigkeit in m/s, falls OSM keine Fahrzeit kennt. */
const DEFAULT_SPEED = { cable_car: 10, gondola: 5, mixed_lift: 5, chair_lift: 3.5, drag_lift: 3, 't-bar': 3, 'j-bar': 3, platter: 3, rope_tow: 2, magic_carpet: 0.6 };

const QUERY_SKI = `[out:json][timeout:180];(way["piste:type"](${BB});relation["piste:type"](${BB});way["aerialway"](${BB});node["aerialway"](${BB});way["landuse"="winter_sports"](${BB});relation["landuse"="winter_sports"](${BB});relation["site"="piste"](${BB}););out body geom;`;
const QUERY_BASE = `[out:json][timeout:180];(way["landuse"="forest"](${BB});relation["landuse"="forest"](${BB});way["natural"~"^(wood|water|bare_rock|scree)$"](${BB});relation["natural"~"^(wood|water|bare_rock|scree)$"](${BB});way["waterway"~"^(river|stream)$"](${BB});way["landuse"~"^(residential|retail|commercial|industrial)$"](${BB});way["highway"~"^(primary|secondary|tertiary|unclassified|residential|living_street)$"](${BB});node["natural"="peak"]["name"](${BB});node["place"~"^(town|village|hamlet)$"](${BB});node["amenity"~"^(restaurant|cafe|bar|pub|biergarten)$"](${BB});way["amenity"~"^(restaurant|cafe|bar|pub)$"](${BB});node["tourism"~"^(alpine_hut|wilderness_hut)$"](${BB});way["tourism"~"^(alpine_hut)$"](${BB}););out body geom qt;`;

// ---------------------------------------------------------------- Laden

const exists = (url) => access(url).then(() => true, () => false);

async function cached(name, load) {
  const file = new URL(name, CACHE);
  if (await exists(file)) return file;
  console.log(`Lade ${name} …`);
  await mkdir(CACHE, { recursive: true });
  await writeFile(file, Buffer.from(await load()));
  return file;
}

async function overpass(query) {
  const res = await fetch(OVERPASS, { method: 'POST', body: new URLSearchParams({ data: query }) });
  if (!res.ok) throw new Error(`Overpass ${res.status}`);
  return res.arrayBuffer();
}

const skiFile = await cached('osm-ski.json', () => overpass(QUERY_SKI));
const baseFile = await cached('osm-base.json', () => overpass(QUERY_BASE));
const demFile = await cached('dem-N47-E010.tif', async () => (await fetch(DEM_URL)).arrayBuffer());

const ski = JSON.parse(await readFile(skiFile, 'utf8'));
const base = JSON.parse(await readFile(baseFile, 'utf8'));
const osmTimestamp = ski.osm3s?.timestamp_osm_base ?? '';

// ---------------------------------------------------------------- Geometrie

const R = 6371008.8;
const rad = (d) => (d * Math.PI) / 180;
function dist(a, b) {
  const dLat = rad(b[1] - a[1]);
  const dLon = rad(b[0] - a[0]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
const lineLength = (c) => c.slice(1).reduce((s, p, i) => s + dist(c[i], p), 0);
const round5 = (x) => Math.round(x * 1e5) / 1e5;
const roundCoord = ([lon, lat]) => [round5(lon), round5(lat)];

function pointInPolygon([x, y], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Abstand Punkt–Strecke in Metern (lokal eben genähert). */
function distToSegment(p, a, b) {
  const k = Math.cos(rad(p[1]));
  const ax = (a[0] - p[0]) * k, ay = a[1] - p[1];
  const bx = (b[0] - p[0]) * k, by = b[1] - p[1];
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2)) : 0;
  return Math.hypot(ax + t * dx, ay + t * dy) * ((Math.PI / 180) * R);
}
function distToRing(p, ring) {
  let best = Infinity;
  for (let i = 1; i < ring.length; i++) best = Math.min(best, distToSegment(p, ring[i - 1], ring[i]));
  return best;
}

/** Douglas-Peucker in Metern. */
function simplify(coords, tol) {
  if (coords.length < 3) return coords;
  const keep = new Uint8Array(coords.length);
  keep[0] = keep[coords.length - 1] = 1;
  const stack = [[0, coords.length - 1]];
  while (stack.length) {
    const [i0, i1] = stack.pop();
    let max = 0, idx = -1;
    for (let i = i0 + 1; i < i1; i++) {
      const d = distToSegment(coords[i], coords[i0], coords[i1]);
      if (d > max) (max = d), (idx = i);
    }
    if (max > tol && idx > 0) {
      keep[idx] = 1;
      stack.push([i0, idx], [idx, i1]);
    }
  }
  return coords.filter((_, i) => keep[i]);
}

// ---------------------------------------------------------------- Höhenmodell

const STEP = 1 / 3600; // GLO-30: 1 Bogensekunde, Pixelmitte auf ganzen Sekunden
const tiff = await fromFile(new URL(demFile).pathname);
const image = await tiff.getImage();
const [ox, oy] = image.getOrigin(); // 10, 48
const x0 = Math.floor((BBOX.w - ox) / STEP);
const x1 = Math.ceil((BBOX.e - ox) / STEP);
const y0 = Math.floor((oy - BBOX.n) / STEP);
const y1 = Math.ceil((oy - BBOX.s) / STEP);
const [raster] = await image.readRasters({ window: [x0, y0, x1 + 1, y1 + 1] });
const demW = x1 - x0 + 1;
const demH = y1 - y0 + 1;
const demWest = ox + x0 * STEP;
const demNorth = oy - y0 * STEP;
const dem16 = new Uint16Array(demW * demH);
for (let i = 0; i < dem16.length; i++) dem16[i] = Math.max(0, Math.min(65535, Math.round(raster[i] * 10)));

function ele([lon, lat]) {
  const fx = (lon - demWest) / STEP;
  const fy = (demNorth - lat) / STEP;
  const ix = Math.max(0, Math.min(demW - 2, Math.floor(fx)));
  const iy = Math.max(0, Math.min(demH - 2, Math.floor(fy)));
  const tx = Math.max(0, Math.min(1, fx - ix));
  const ty = Math.max(0, Math.min(1, fy - iy));
  const v = (x, y) => dem16[y * demW + x] / 10;
  return (
    v(ix, iy) * (1 - tx) * (1 - ty) + v(ix + 1, iy) * tx * (1 - ty) + v(ix, iy + 1) * (1 - tx) * ty + v(ix + 1, iy + 1) * tx * ty
  );
}

// ---------------------------------------------------------------- Gebiete

const byKey = new Map(ski.elements.map((e) => [`${e.type}/${e.id}`, e]));
const geom = (way) => way.geometry.map((p) => [p.lon, p.lat]);

const areas = AREAS.map((a) => {
  const way = byKey.get(`way/${a.polygonWay}`);
  if (!way) throw new Error(`Gebietsgrenze ${a.polygonWay} fehlt`);
  const polygon = geom(way);
  const site = byKey.get(`relation/${a.siteRelation}`);
  const members = new Set((site?.members ?? []).filter((m) => m.type === 'way').map((m) => m.ref));
  const lons = polygon.map((p) => p[0]);
  const lats = polygon.map((p) => p[1]);
  return { ...a, polygon, members, bbox: [Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)] };
});

/** Gebiet eines Wegs: Mitglied der Gebiets-Relation oder überwiegend in/nahe der Grenze. */
function areaOf(way, coords, bufferM) {
  for (const a of areas) if (a.members.has(way.id)) return a;
  for (const a of areas) {
    const near = coords.filter((p) => pointInPolygon(p, a.polygon) || distToRing(p, a.polygon) < bufferM).length;
    if (near / coords.length >= 0.6) return a;
  }
  return undefined;
}

// ---------------------------------------------------------------- Lifte

function parseDuration(v) {
  if (!v) return undefined;
  const iso = /^PT(?:(\d+)M)?(?:(\d+)S)?$/i.exec(v);
  if (iso) return Number(iso[1] ?? 0) * 60 + Number(iso[2] ?? 0);
  const mmss = /^(\d+):(\d{1,2})$/.exec(v);
  if (mmss) return Number(mmss[1]) * 60 + Number(mmss[2]);
  const min = Number(v.replace(',', '.'));
  return Number.isFinite(min) && min > 0 ? Math.round(min * 60) : undefined;
}

const stations = ski.elements.filter((e) => e.type === 'node' && e.tags?.aerialway === 'station' && e.tags?.name);
const stationNear = (p) => {
  let best;
  for (const s of stations) {
    const d = dist(p, [s.lon, s.lat]);
    if (d < 120 && (!best || d < best.d)) best = { d, name: s.tags.name };
  }
  return best?.name;
};

const lifts = [];
for (const e of ski.elements) {
  if (e.type !== 'way' || !LIFT_TYPES.has(e.tags?.aerialway)) continue;
  if (e.tags.disused === 'yes' || e.tags.abandoned === 'yes') continue;
  let coords = geom(e);
  const area = areaOf(e, coords, 150);
  if (!area) continue;
  if (ele(coords[0]) > ele(coords.at(-1))) coords = coords.reverse();
  const lengthM = lineLength(coords);
  const bottomEle = ele(coords[0]);
  const topEle = ele(coords.at(-1));
  const type = e.tags.aerialway;
  const durationSec = parseDuration(e.tags['aerialway:duration']);
  const speed = durationSec ? lengthM / durationSec : DEFAULT_SPEED[type];
  const osmName = e.tags.name;
  const curated = osmName ? LIFT_NAMES[osmName] : undefined;
  lifts.push({
    id: `w${e.id}`,
    area: area.id,
    name: curated?.name ?? osmName ?? (type === 'magic_carpet' ? 'Förderband' : 'Schlepplift'),
    ...(curated?.group ? { group: curated.group } : {}),
    ...(e.tags.ref ? { ref: e.tags.ref } : {}),
    type,
    ...(e.tags['aerialway:occupancy'] ? { occupancy: Number(e.tags['aerialway:occupancy']) || undefined } : {}),
    speed: Math.round(speed * 10) / 10,
    lengthM: Math.round(lengthM),
    bottomEle: Math.round(bottomEle),
    topEle: Math.round(topEle),
    ...(stationNear(coords[0]) ? { bottomStation: stationNear(coords[0]) } : {}),
    ...(stationNear(coords.at(-1)) ? { topStation: stationNear(coords.at(-1)) } : {}),
    coords: coords.map(roundCoord),
  });
}
// Sektionen einer Bahn tragen in OSM oft die Fahrzeit der ganzen Bahn.
for (const l of lifts) {
  if (!l.group) continue;
  const sections = lifts.filter((o) => o.group === l.group);
  const raw = ski.elements.find((e) => e.type === 'way' && `w${e.id}` === l.id)?.tags?.['aerialway:duration'];
  const sameDuration = sections.every((o) => ski.elements.find((e) => e.type === 'way' && `w${e.id}` === o.id)?.tags?.['aerialway:duration'] === raw);
  const dur = parseDuration(raw);
  if (dur && sameDuration && sections.length > 1) {
    const total = sections.reduce((s, o) => s + o.lengthM, 0);
    l.speed = Math.round((total / dur) * 10) / 10;
  }
}
lifts.sort((a, b) => a.area.localeCompare(b.area) || b.topEle - a.topEle);

// ---------------------------------------------------------------- Pisten

const pisteWays = [];
const seenWays = new Set();
/** Wege einer Pisten-Relation (z. B. „Talabfahrt Seealpe“) erben deren Namen und Nummer. */
const routeTags = new Map();
for (const e of ski.elements) {
  if (e.type === 'relation' && e.tags?.['piste:type'] === 'downhill') {
    for (const m of e.members) if (m.type === 'way') routeTags.set(m.ref, e.tags);
  }
}
function addPiste(id, ownTags, coords, nodes) {
  const rel = routeTags.get(id) ?? {};
  const tags = { ...ownTags };
  if (!tags['piste:name'] && !tags.name && (rel['piste:name'] ?? rel.name)) tags.name = rel['piste:name'] ?? rel.name;
  if (!tags['piste:ref'] && !tags.ref && (rel['piste:ref'] ?? rel.ref)) tags.ref = rel['piste:ref'] ?? rel.ref;
  tags['piste:difficulty'] ??= rel['piste:difficulty'];
  if (seenWays.has(id)) return;
  const area = areaOf({ id }, coords, 120);
  if (!area) return;
  seenWays.add(id);
  // OSM zeichnet Pisten bergab; zur Sicherheit mit dem Höhenmodell prüfen.
  if (ele(coords[0]) + 5 < ele(coords.at(-1))) {
    coords = coords.reverse();
    nodes = nodes?.slice().reverse();
  }
  const rawName = tags['piste:name'] ?? tags.name;
  const name = rawName ? PISTE_NAME_FIXES[rawName] ?? rawName : undefined;
  const ref = tags['piste:ref'] ?? tags.ref;
  pisteWays.push({
    id: `w${id}`,
    area: area.id,
    ...(name ? { name } : {}),
    ...(ref ? { ref } : {}),
    difficulty: tags['piste:difficulty'] ?? 'intermediate',
    ...(tags['piste:grooming'] ? { grooming: tags['piste:grooming'] } : {}),
    lengthM: Math.round(lineLength(coords)),
    topEle: Math.round(ele(coords[0])),
    bottomEle: Math.round(ele(coords.at(-1))),
    coords: coords.map(roundCoord),
    nodes,
  });
}
for (const e of ski.elements) {
  if (e.type === 'way' && e.tags?.['piste:type'] === 'downhill' && e.tags.area !== 'yes') addPiste(e.id, e.tags, geom(e), e.nodes);
}
// Pisten, die nur über eine Routen-Relation beschrieben sind (z. B. „Talabfahrt Seealpe“)
for (const e of ski.elements) {
  if (e.type !== 'relation' || e.tags?.['piste:type'] !== 'downhill') continue;
  for (const m of e.members) {
    if (m.type === 'way' && m.geometry && !seenWays.has(m.ref)) addPiste(m.ref, e.tags, m.geometry.map((p) => [p.lon, p.lat]), undefined);
  }
}

// Logische Pisten (Nummer bzw. Name) für Checkliste und Statistik
const DIFF_ORDER = ['novice', 'easy', 'intermediate', 'advanced', 'expert', 'freeride'];
const pisteGroups = new Map();
for (const p of pisteWays) {
  const key = `${p.area}:${p.ref ?? p.name ?? p.id}`;
  p.group = key;
  const g = pisteGroups.get(key) ?? { id: key, area: p.area, name: p.name, ref: p.ref, difficulty: p.difficulty, lengthM: 0, topEle: -Infinity, bottomEle: Infinity, ways: [] };
  g.name ??= p.name;
  if (DIFF_ORDER.indexOf(p.difficulty) > DIFF_ORDER.indexOf(g.difficulty)) g.difficulty = p.difficulty;
  g.lengthM += p.lengthM;
  g.topEle = Math.max(g.topEle, p.topEle);
  g.bottomEle = Math.min(g.bottomEle, p.bottomEle);
  g.ways.push(p.id);
  pisteGroups.set(key, g);
}

// ---------------------------------------------------------------- Beispielrouten (Graph)

// Knoten = OSM-Knoten der Pisten; Kanten bergab entlang der Wege.
const nodeCoord = new Map();
const adj = new Map();
const addEdge = (from, to, cost, step) => {
  if (!adj.has(from)) adj.set(from, []);
  adj.get(from).push({ to, cost, step });
};
pisteWays.forEach((p, wi) => {
  if (!p.nodes) {
    // Relationsmitglieder ohne Knoten-IDs: künstliche IDs
    p.nodes = p.coords.map((_, i) => `${p.id}:${i}`);
  }
  p.nodes.forEach((n, i) => nodeCoord.set(n, p.coords[i]));
  for (let i = 1; i < p.nodes.length; i++) {
    addEdge(p.nodes[i - 1], p.nodes[i], dist(p.coords[i - 1], p.coords[i]), { wi, i: i - 1 });
  }
});
// Lücken im Netz: Wegende ohne Fortsetzung → nächster Pistenknoten (≤ 35 m)
const allNodes = [...nodeCoord.entries()];
for (const p of pisteWays) {
  const end = p.nodes.at(-1);
  if ((adj.get(end) ?? []).length) continue;
  let best;
  for (const [n, c] of allNodes) {
    if (p.nodes.includes(n)) continue;
    const d = dist(nodeCoord.get(end), c);
    if (d < 35 && ele(c) < ele(nodeCoord.get(end)) + 8 && (!best || d < best.d)) best = { n, d };
  }
  if (best) addEdge(end, best.n, best.d, null);
}
// Lifte anbinden
for (const l of lifts) {
  const top = l.coords.at(-1);
  const bottom = l.coords[0];
  for (const [n, c] of allNodes) {
    const dTop = dist(top, c);
    if (dTop < 200 && Math.abs(ele(c) - l.topEle) < 40) addEdge(`top:${l.id}`, n, dTop, null);
    const dBottom = dist(bottom, c);
    if (dBottom < 200 && Math.abs(ele(c) - l.bottomEle) < 40) addEdge(n, `bottom:${l.id}`, dBottom, null);
  }
}

function dijkstra(start, penalty) {
  const best = new Map([[start, 0]]);
  const prev = new Map();
  const open = [[0, start]];
  while (open.length) {
    open.sort((a, b) => a[0] - b[0]);
    const [d, n] = open.shift();
    if (d > (best.get(n) ?? Infinity)) continue;
    for (const e of adj.get(n) ?? []) {
      const key = e.step ? `${e.step.wi}:${e.step.i}` : '';
      const nd = d + e.cost * (penalty?.has(key) ? 4 : 1);
      if (nd < (best.get(e.to) ?? Infinity)) {
        best.set(e.to, nd);
        prev.set(e.to, { from: n, step: e.step });
        open.push([nd, e.to]);
      }
    }
  }
  return prev;
}
function pathTo(prev, target) {
  const steps = [];
  let n = target;
  while (prev.has(n)) {
    const p = prev.get(n);
    if (p.step) steps.unshift(p.step);
    n = p.from;
  }
  return steps;
}
/** Schritte → Abschnitte [Pistenweg, von, bis] */
function slices(steps) {
  const out = [];
  for (const s of steps) {
    const last = out.at(-1);
    if (last && last[0] === s.wi && last[2] === s.i) last[2] = s.i + 1;
    else out.push([s.wi, s.i, s.i + 1]);
  }
  return out;
}

const routes = [];
for (const from of lifts) {
  if (from.type === 'magic_carpet') continue;
  const prev = dijkstra(`top:${from.id}`);
  for (const to of lifts) {
    if (to.type === 'magic_carpet' || to.area !== from.area) continue;
    const steps = pathTo(prev, `bottom:${to.id}`);
    if (!steps.length) continue;
    const variants = [steps];
    const alt = pathTo(dijkstra(`top:${from.id}`, new Set(steps.map((s) => `${s.wi}:${s.i}`))), `bottom:${to.id}`);
    const overlap = alt.filter((s) => steps.some((t) => t.wi === s.wi && t.i === s.i)).length / Math.max(1, alt.length);
    if (alt.length && overlap < 0.7) variants.push(alt);
    for (const v of variants) {
      const sl = slices(v);
      const coords = sl.flatMap(([wi, a, b]) => pisteWays[wi].coords.slice(a, b + 1));
      const lengthM = lineLength(coords);
      const dropM = ele(coords[0]) - ele(coords.at(-1));
      if (lengthM < 150 || dropM < 20) continue;
      routes.push({ from: from.id, to: to.id, slices: sl.map(([wi, a, b]) => [pisteWays[wi].id, a, b]), lengthM: Math.round(lengthM), dropM: Math.round(dropM) });
    }
  }
}

// ---------------------------------------------------------------- Hütten, Gipfel, Orte

const inBox = ([lon, lat]) => lon >= BBOX.w && lon <= BBOX.e && lat >= BBOX.s && lat <= BBOX.n;
const centroid = (c) => [c.reduce((s, p) => s + p[0], 0) / c.length, c.reduce((s, p) => s + p[1], 0) / c.length];
const huts = [];
const peaks = [];
const places = [];
for (const e of base.elements) {
  const t = e.tags ?? {};
  const pos = e.type === 'node' ? [e.lon, e.lat] : e.geometry ? centroid(geom(e)) : undefined;
  if (!pos || !inBox(pos) || !t.name) continue;
  if (/^(restaurant|cafe|bar|pub|biergarten)$/.test(t.amenity ?? '') || /hut$/.test(t.tourism ?? '')) {
    huts.push({ name: t.name, pos: roundCoord(pos), ele: Math.round(ele(pos)) });
  } else if (t.natural === 'peak') {
    peaks.push({ name: t.name, pos: roundCoord(pos), ele: Number(t.ele) || Math.round(ele(pos)) });
  } else if (t.place) {
    places.push({ name: t.name, pos: roundCoord(pos), kind: t.place });
  }
}
// Doppelte Hütten (Knoten und Gebäude) zusammenfassen
const uniqueHuts = huts.filter((h, i) => !huts.slice(0, i).some((o) => o.name === h.name && dist(o.pos, h.pos) < 150));

// ---------------------------------------------------------------- Grundkarte (GeoJSON)

/** Ringe aus Multipolygon-Teilstücken zusammensetzen. */
function assembleRings(parts) {
  const rings = [];
  const pool = parts.map((p) => p.slice());
  const same = (a, b) => a[0] === b[0] && a[1] === b[1];
  while (pool.length) {
    let ring = pool.shift();
    let grown = true;
    while (!same(ring[0], ring.at(-1)) && grown) {
      grown = false;
      for (let i = 0; i < pool.length; i++) {
        const p = pool[i];
        if (same(ring.at(-1), p[0])) ring = ring.concat(p.slice(1));
        else if (same(ring.at(-1), p.at(-1))) ring = ring.concat(p.slice(0, -1).reverse());
        else if (same(ring[0], p.at(-1))) ring = p.concat(ring.slice(1));
        else if (same(ring[0], p[0])) ring = p.slice().reverse().concat(ring.slice(1));
        else continue;
        pool.splice(i, 1);
        grown = true;
        break;
      }
    }
    if (same(ring[0], ring.at(-1)) && ring.length >= 4) rings.push(ring);
  }
  return rings;
}

/** Polygon am Kartenrand abschneiden (Sutherland–Hodgman). */
function clipRing(ring) {
  const edges = [
    (p) => p[0] >= BBOX.w, (p) => p[0] <= BBOX.e, (p) => p[1] >= BBOX.s, (p) => p[1] <= BBOX.n,
  ];
  const cut = [
    (a, b) => [BBOX.w, a[1] + ((b[1] - a[1]) * (BBOX.w - a[0])) / (b[0] - a[0])],
    (a, b) => [BBOX.e, a[1] + ((b[1] - a[1]) * (BBOX.e - a[0])) / (b[0] - a[0])],
    (a, b) => [a[0] + ((b[0] - a[0]) * (BBOX.s - a[1])) / (b[1] - a[1]), BBOX.s],
    (a, b) => [a[0] + ((b[0] - a[0]) * (BBOX.n - a[1])) / (b[1] - a[1]), BBOX.n],
  ];
  let out = ring.slice(0, -1);
  for (let k = 0; k < 4 && out.length; k++) {
    const input = out;
    out = [];
    for (let i = 0; i < input.length; i++) {
      const cur = input[i];
      const prev = input[(i + input.length - 1) % input.length];
      const inCur = edges[k](cur);
      const inPrev = edges[k](prev);
      if (inCur) {
        if (!inPrev) out.push(cut[k](prev, cur));
        out.push(cur);
      } else if (inPrev) out.push(cut[k](prev, cur));
    }
  }
  return out.length >= 3 ? [...out, out[0]] : null;
}
/** Linie auf den Kartenausschnitt beschränken (Teilstücke außerhalb entfallen). */
function clipLine(coords) {
  const parts = [];
  let cur = [];
  for (const p of coords) {
    if (inBox(p)) cur.push(p);
    else {
      if (cur.length) {
        cur.push(p);
        parts.push(cur);
      }
      cur = [];
    }
  }
  if (cur.length > 1) parts.push(cur);
  return parts.filter((p) => p.length > 1);
}

function polyKind(t) {
  if (t.landuse === 'forest' || t.natural === 'wood') return 'forest';
  if (t.natural === 'bare_rock') return 'rock';
  if (t.natural === 'scree') return 'scree';
  if (t.natural === 'water') return 'water';
  if (/^(residential|retail|commercial|industrial)$/.test(t.landuse ?? '')) return 'town';
  return undefined;
}
const TOL = { forest: 6, rock: 6, scree: 6, water: 3, town: 5 };

const features = [];
for (const e of base.elements) {
  const t = e.tags ?? {};
  const kind = polyKind(t);
  if (kind && (e.type === 'way' || e.type === 'relation')) {
    let outers, inners;
    if (e.type === 'way') {
      const c = geom(e);
      if (c.length < 4 || c[0][0] !== c.at(-1)[0] || c[0][1] !== c.at(-1)[1]) continue;
      outers = [c];
      inners = [];
    } else {
      const parts = (role) => e.members.filter((m) => m.type === 'way' && m.geometry && (m.role || 'outer') === role).map((m) => m.geometry.map((p) => [p.lon, p.lat]));
      outers = assembleRings(parts('outer'));
      inners = assembleRings(parts('inner'));
    }
    for (const outer of outers) {
      const clipped = clipRing(simplify(outer, TOL[kind]));
      if (!clipped) continue;
      const holes = inners
        .filter((r) => pointInPolygon(r[0], outer))
        .map((r) => clipRing(simplify(r, TOL[kind])))
        .filter(Boolean);
      features.push({ type: 'Feature', properties: { k: kind }, geometry: { type: 'Polygon', coordinates: [clipped, ...holes].map((r) => r.map(roundCoord)) } });
    }
  }
  if (e.type === 'way' && (t.waterway === 'river' || (t.waterway === 'stream' && t.name))) {
    for (const part of clipLine(simplify(geom(e), 4))) {
      features.push({ type: 'Feature', properties: { k: t.waterway, ...(t.name ? { name: t.name } : {}) }, geometry: { type: 'LineString', coordinates: part.map(roundCoord) } });
    }
  }
  if (e.type === 'way' && t.highway) {
    const major = /^(primary|secondary)$/.test(t.highway);
    for (const part of clipLine(simplify(geom(e), 4))) {
      features.push({ type: 'Feature', properties: { k: major ? 'road-major' : 'road-minor' }, geometry: { type: 'LineString', coordinates: part.map(roundCoord) } });
    }
  }
}
for (const p of peaks) features.push({ type: 'Feature', properties: { k: 'peak', name: p.name, ele: p.ele }, geometry: { type: 'Point', coordinates: p.pos } });
for (const p of places) features.push({ type: 'Feature', properties: { k: 'place', name: p.name, kind: p.kind }, geometry: { type: 'Point', coordinates: p.pos } });

// ---------------------------------------------------------------- Schreiben

await mkdir(OUT, { recursive: true });
const data = {
  version: 1,
  osmTimestamp,
  attribution: '© OpenStreetMap-Mitwirkende (ODbL) · Höhen: Copernicus DEM GLO-30 © DLR e.V. 2010-2014 und © Airbus Defence and Space GmbH 2014-2018, bereitgestellt im Rahmen von COPERNICUS durch die EU und die ESA',
  bbox: [BBOX.w, BBOX.s, BBOX.e, BBOX.n],
  dem: { file: 'dem.bin', west: demWest, north: demNorth, step: STEP, width: demW, height: demH, scale: 0.1 },
  areas: areas.map(({ id, name, region, polygon, bbox }) => ({ id, name, region, bbox: bbox.map(round5), polygon: polygon.map(roundCoord) })),
  lifts,
  pistes: pisteWays.map(({ nodes: _nodes, ...p }) => p),
  pisteGroups: [...pisteGroups.values()].map((g) => ({ ...g, lengthM: Math.round(g.lengthM) })),
  huts: uniqueHuts,
  routes,
};
await writeFile(new URL('oberstdorf.json', OUT), JSON.stringify(data));
await writeFile(new URL('dem.bin', OUT), Buffer.from(dem16.buffer));
await writeFile(new URL('basemap.json', OUT), JSON.stringify({ type: 'FeatureCollection', features }));

const kb = (s) => `${Math.round(s.length / 1024)} KB`;
console.log(`Gebiete ${areas.length} · Lifte ${lifts.length} · Pistenwege ${pisteWays.length} (${pisteGroups.size} Pisten) · Hütten ${uniqueHuts.length} · Routen ${routes.length}`);
console.log(`oberstdorf.json ${kb(JSON.stringify(data))} · dem.bin ${demW}×${demH} (${Math.round(dem16.byteLength / 1024)} KB) · basemap.json ${features.length} Objekte, ${kb(JSON.stringify({ features }))}`);

if (process.env.DEBUG_SKI) {
  for (const l of lifts) {
    const tops = (adj.get(`top:${l.id}`) ?? []).length;
    let bottoms = 0;
    for (const [, es] of adj) bottoms += es.filter((e) => e.to === `bottom:${l.id}`).length;
    console.log(l.name.padEnd(32), 'top→', tops, 'bottom←', bottoms);
  }
  const t7 = pisteWays.find((p) => p.ref === '7' && p.area === 'nebelhorn');
  console.log('Talabfahrt 7 start/end', t7.coords[0], t7.coords.at(-1), t7.topEle, t7.bottomEle);
}

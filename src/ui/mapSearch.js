/* Pure searchable place catalog, waypoint math and ridden-trail recording for the city map. */

import { WORDS } from '#city/facts';
import { access } from '../underground/access.js';

const DIACRITICS = /[\u0300-\u036f]/g;
const DOCK_PREFIX = /^\d+\s*-?\s*/;

export const normalize = s => String(s ?? '').normalize('NFD').replace(DIACRITICS, '').toLowerCase().trim();

const KIND_PRIORITY = { launch: -.5, site: -.2, landmark: 0, hood: 1, metro: 2, tram: 2, bus: 2.8, public: 2.5, street: 3, dock: 4 };
export const KIND_LABEL = { launch: 'Hang gliding', landmark: 'Landmark', hood: 'Neighborhood', metro: 'Metro', tram: WORDS.tram, bus: 'Bus stop', public: 'Public building', street: 'Street', dock: WORDS.bikes };

// What people type in English, Catalan or Spanish for each kind of public building.
const ALSO = {
  School: 'school escola colegio collegi col·legi escuela institut instituto', University: 'university universitat universidad facultat facultad campus', Hospital: 'hospital clinic clinica', 'Health center': 'health center centre salut salud cap ambulatori ambulatorio medical doctor',
  Church: 'church esglesia iglesia parroquia chapel', Temple: 'temple church mosque mesquita mezquita synagogue sinagoga', Museum: 'museum museu museo gallery', Theater: 'theater theatre teatre teatro cinema concert', Library: 'library biblioteca', Market: 'market mercat mercado',
  Police: 'police policia comissaria comisaria', 'Fire station': 'fire station bombers bomberos firefighters', Station: 'station estacio estacion train tren renfe', 'Public building': 'public building civic centre center centre civic',
};
/** The name of the nearest of some places [name, x, z], or nothing when none lies within reach. */
function nearestName(places, x, z, reach) {
  let best = reach, name = '';
  for (const [n, px, pz] of places ?? []) {
    const d = Math.hypot(px - x, pz - z);
    if (d < best) { best = d; name = n; }
  }
  return name;
}
/** The neighborhood a spot belongs to, or nothing far from all of them. */
const hoodOf = (city, x, z, reach = 1500) => nearestName(city.hoods, x, z, reach);

/** A place below ground as the map has it: at its sign in the street. */
export const siteOf = p => ({ name: p.name, x: p.front[0], z: p.front[1], kind: 'site', playable: !!p.plan, sub: `${p.plan ? '' : 'Sign only · '}${p.kind} · ${access(p)}`, key: normalize(`${p.name} ${p.sign} ${p.kind} ${p.museum ? 'museums gallery paintings' : 'underground'}${p.plan ? ' playable' : ''}`) });

/** Build a deduplicated, searchable list of places from city.json (plus tram stops once loaded). */
export function buildPlaces(city) {
  const out = [...city.sites ?? [], ...city.museums ?? []].map(siteOf);
  for (const site of city.launches ?? []) {
    const terms = site.roof ? 'lift elevator rooftop' : 'hill slope';
    out.push({ ...site, key: normalize(site.name + ' launch glider hang gliding ' + terms) });
  }
  for (const [name, x, z] of city.finds ?? []) {
    out.push({ name, x, z, kind: 'landmark', sub: 'Landmark', key: normalize(name) });
  }
  for (const [name, x, z] of city.hoods ?? []) {
    out.push({ name, x, z, kind: 'hood', sub: 'Neighborhood', key: normalize(name) });
  }
  // Schools, hospitals, markets, churches... A name already listed above is not repeated.
  // The same name elsewhere is another place, told apart by its neighborhood.
  const taken = new Map(out.map(p => [p.key, [p]])), FAR = 350;
  for (const [name, x, z, sub] of city.public ?? []) {
    const key = normalize(name), same = taken.get(key) ?? [];
    if (same.some(p => Math.hypot(p.x - x, p.z - z) < FAR && (p.kind !== 'public' || p.kindOf === sub))) continue;
    const p = { name, x, z, kind: 'public', kindOf: sub, sub, key: normalize(name + ' ' + sub), also: normalize(ALSO[sub]) };
    taken.set(key, [...same, p]);
    out.push(p);
  }
  for (const l of taken.values()) if (l.filter(p => p.kind === 'public').length > 1 || l.length > 1) {
    for (const p of l) if (p.kind === 'public') { const hood = hoodOf(city, p.x, p.z); if (hood) { p.sub += ' · ' + hood; p.key += ' ' + normalize(hood); } }
  }
  const stops = new Map();
  for (const [x, z, rawName, lines = [], rawKind] of city.metro ?? []) {
    if (!rawName) continue;
    const kind = rawKind === 'tram' ? 'tram' : 'metro';
    const k = kind + ':' + normalize(rawName);
    let rec = stops.get(k);
    if (!rec) {
      rec = { name: rawName, x, z, kind, lines: new Set(), n: 0 };
      stops.set(k, rec);
    }
    rec.x = (rec.x * rec.n + x) / (rec.n + 1);
    rec.z = (rec.z * rec.n + z) / (rec.n + 1);
    rec.n++;
    for (const l of lines) rec.lines.add(l);
  }
  for (const s of stops.values()) {
    const tag = [...s.lines].sort().join(' · ');
    const sub = tag ? `${KIND_LABEL[s.kind]} ${tag}` : KIND_LABEL[s.kind];
    out.push({ name: s.name, x: s.x, z: s.z, kind: s.kind, sub, key: normalize(s.name + ' ' + tag) });
  }
  // Bus stops, one for each name: a pair on both sides of a street is one place.
  const halts = new Set();
  for (const [x, z, name] of city.busStops ?? []) {
    const key = normalize(name); if (!name || halts.has(key)) continue;
    halts.add(key);
    out.push({ name, x, z, kind: 'bus', sub: KIND_LABEL.bus, key });
  }
  // Keep the longest segment per street name so each street appears once.
  const streets = new Map();
  for (const [name, x, z, , len = 0] of city.streets ?? []) {
    if (!name) continue;
    const k = normalize(name);
    const prev = streets.get(k);
    if (!prev || len > prev.len) streets.set(k, { name, x, z, len, key: k });
  }
  for (const s of streets.values()) {
    out.push({ name: s.name, x: s.x, z: s.z, kind: 'street', sub: 'Street', key: s.key });
  }
  for (const [x, z, rawName] of city.docks ?? []) {
    if (!rawName) continue;
    const name = rawName.replace(DOCK_PREFIX, '').trim() || rawName;
    out.push({ name, x, z, kind: 'dock', sub: WORDS.bikes, key: normalize(name + ' ' + rawName) });
  }
  return out;
}

/** Rank matching places: prefix > word-start > substring > another word for its kind, then kind priority, then the nearest to `me` or the shortest name. */
export function searchPlaces(places, query, limit = 8, me = null) {
  const q = normalize(query);
  if (!q) return [];
  const tokens = q.split(/\s+/).filter(Boolean);
  const scored = [];
  for (const p of places) {
    let ok = true, best = 3, kindOnly = false;
    for (const tok of tokens) {
      const idx = p.key.indexOf(tok);
      if (idx < 0) { if (p.also && (' ' + p.also).includes(' ' + tok)) { kindOnly = true; continue; } ok = false; break; }
      const tier = idx === 0 ? 0 : (p.key[idx - 1] === ' ' || p.key[idx - 1] === '-' || p.key[idx - 1] === "'" || p.key[idx - 1] === '’') ? 1 : 2;
      if (tier < best) best = tier;
    }
    if (!ok) continue;
    const pri = KIND_PRIORITY[p.kind] ?? 5;
    // Only the kind was asked for ("theatre"): the nearest ones come first.
    const near = me && p.also && tokens.every(t => (' ' + p.also).includes(' ' + t));
    scored.push([kindOnly && best === 3 ? 22 + pri : best * 10 + pri, near ? Math.hypot(p.x - me.x, p.z - me.z) / 100 : p.name.length, p]);
  }
  scored.sort((a, b) => a[0] - b[0] || !!b[2].playable - !!a[2].playable || a[1] - b[1] || a[2].name.localeCompare(b[2].name));
  return scored.slice(0, limit).map(r => r[2]);
}

/** Describe an arbitrary clicked point using the nearest street or neighborhood in city.json. */
export function nearestLabel(city, x, z) {
  return nearestName(city.streets, x, z, 140) || hoodOf(city, x, z, 900) || 'Pinned spot';
}

export function formatDistance(metres) {
  if (metres < 1000) return `${Math.round(metres / 10) * 10} m`;
  return `${(metres / 1000).toFixed(1)} km`;
}

/** Append a point to the ridden trail, breaking segments on large jumps (> 120 m). */
export function recordTrail(trail, x, z, minStep = 14, maxPoints = 1200) {
  const rx = Math.round(x), rz = Math.round(z);
  let last = null;
  for (let i = trail.length - 1; i >= 0; i--) if (trail[i]) { last = trail[i]; break; }
  if (last) {
    const d = Math.hypot(rx - last[0], rz - last[1]);
    if (d < minStep) return false;
    if (d > 120 && trail.at(-1) !== null) trail.push(null);
  }
  trail.push([rx, rz]);
  if (trail.length > maxPoints) {
    trail.splice(0, trail.length - maxPoints);
    while (trail.length && trail[0] === null) trail.shift();
  }
  return true;
}

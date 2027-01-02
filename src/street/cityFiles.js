import { PLACE, WORLD } from '../shared/place.js';
import { setSeafront } from '#city/scenery';
import { setBasins, setRiver } from '../shared/river.js';
import { agesSeen, setAges } from '../buildings/ages.js';
import { loadIndustry } from '../buildings/factories.js';
import { setPortGround } from './portGround.js';
import { setPlaces, setUses } from '../buildings/places.js';
import { setSeen } from '../buildings/quarters.js';
import { setTrades } from '../buildings/shopRecords.js';
import { setFronts } from '../buildings/readFronts.js';
import { setBotany } from '../nature/nature.js';
import { land } from '../shared/land.js';
import { countryside } from '../nature/forestRules.js';
import { loadMuseums } from '../museum/files.js';
import { setStands } from '../transit/stands.js';
import { setBorders } from './lamps.js';

/** One of the city's own files. */
export async function cityFile(name) {
  const answer = await fetch(WORLD + name);
  if (!answer.ok) throw Error('missing ' + name);
  return answer.json();
}

/** Brings what is known about the city and hands each part to those who use it. Only the first three files must be there. */
export async function loadCity() {
  const maybe = (name, use) => cityFile(name).then(use).catch(() => {});
  let front = null, river = null, harbor = {}, tours = [], busNames = [], underground = null, past = null, museums = null;
  const [city, heights, houses, fronts, trades, botany, borders, metro, rails] = await Promise.all([
    cityFile('city.json'), cityFile('heights.json'), cityFile('facades.json'), cityFile('fronts.json').catch(() => ({})),
    cityFile('trades.json').catch(() => []), cityFile('botany.json').catch(() => ({})), cityFile('lights.json').catch(() => ({})),
    cityFile('metro.json').catch(() => []), cityFile('subway.json').catch(() => []),
    maybe('places.json', setPlaces), maybe('uses.json', setUses), maybe('ages.json', setAges), maybe('platforms.json', setStands),
    maybe('bus_names.json', d => { busNames = d; }), maybe('tours.json', d => { tours = d; }), maybe('seafront.json', d => { front = d; }), maybe('history.json', d => { past = d; }), maybe('river.json', d => { river = d; }), maybe('harbor.json', d => { harbor = d; }),
    maybe('underground.json', d => { underground = d; }), PLACE ? null : loadMuseums().then(d => { museums = d; }), maybe('portground.json', setPortGround), loadIndustry()
  ]);
  // a file with its heights in a string has them only near the map
  const sparse = typeof heights.d === 'string'; land.load(heights, sparse ? city.tiles : null);
  if (sparse) land.past = countryside(city.beyond);
  if (front) { land.split(front); setSeafront(front); }
  if (river) { land.split(river); setRiver(river); }
  for (const b of Object.values(harbor)) land.split(b);
  setBasins(Object.values(harbor));
  setSeen(houses, agesSeen(houses));
  setFronts(fronts);
  setTrades(trades);
  setBotany(botany);
  setBorders(borders);
  city.metro = metro.slice();
  city.busStops = busNames;
  city.sites = underground?.places ?? [];
  city.museums = (museums?.places ?? []).map(p => ({ ...p, museum: true, checked: museums.checked }));
  return { city, metro, rails, tours, busNames, underground, past };
}

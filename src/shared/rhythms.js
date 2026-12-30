import { clamp, lerp } from './numbers.js';

export const clockHour = hour => (hour % 24 + 24) % 24;

function curve(points, hour) {
  const high = points.findIndex(([h]) => h > hour);
  const [a, u] = points[high - 1], [b, v] = points[high];
  return lerp(u, v, (hour - a) / (b - a));
}

/** Read the day once from the city's calendar so a resumed or time-shifted scene keeps its routines. */
export function localDay(clock, date) {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: clock.timeZone, weekday: 'short', month: 'numeric', day: 'numeric',
  }).formatToParts(date);
  const { weekday, month, day } = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  if (weekday === 'Sun' || clock.holidays.includes(month + '-' + day)) return 'sunday';
  return weekday === 'Sat' ? 'saturday' : 'weekday';
}

export function rhythms(routine, day, hour) {
  if (!routine) return undefined;
  const h = clockHour(hour), weekend = day !== 'weekday';
  const footfall = curve(routine.footfall[day], h), terraces = curve(routine.terraces, h);
  const home = curve(routine.homes, clockHour(h - (weekend ? .6 : 0)));
  const school = weekend ? 0 : curve(routine.school, h), dogs = curve(routine.dogs, h);
  return {
    day, hour: h, home, dogs, school,
    at(x, z) {
      let district = 'mixed', influence = 0, walk = 1, dine = 1;
      for (const [name, cx, cz, radius, walkers, tables] of routine.districts) {
        const amount = clamp(1 - Math.hypot(x - cx, z - cz) / radius);
        if (amount <= influence) continue;
        district = name;
        influence = amount;
        walk = walkers;
        dine = tables;
      }
      return {
        district, influence, footfall: clamp(footfall * lerp(1, walk, influence)),
        terraces: clamp(terraces * lerp(1, dine, influence) * (weekend ? 1.12 : 1)),
        home, dogs, school,
      };
    },
  };
}

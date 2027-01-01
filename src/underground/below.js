/** All there is below ground under one name: the metro and the places that are not the metro. What is asked goes to the one somebody is in. */
export function makeBelow(...parts) {
  const now = () => parts.find(p => p.on), ways = new WeakMap(); // the same door is the same answer each time
  return {
    get on() { return !!now(); }, get you() { return now().you; }, get news() { return now().news; }, get noise() { return now().noise; },
    /** What is said on arriving: {place, title, text}. */
    get arrival() { return now().arrival; },
    /** The place one is in, as underground.json has it, or null in the metro. */
    get site() { return now()?.site ?? null; },
    /** Its plan for the maps, or null where they go on showing the city. */
    get plan() { return now()?.plan ?? null; },
    /** The way down someone in the street stands in front of. */
    near(x, z) { for (const p of parts) { const door = p.near(x, z); if (door) { if (!ways.has(door)) ways.set(door, { ...door, enter: () => p.enter(door) }); return ways.get(door); } } return null; },
    change(link) { now().change(link); }, leave() { now()?.leave(); }, back() { now().back(); },
    step(dt, asked, hour) { return now().step(dt, asked, hour); }, eye(look) { now().eye(look); }, draw(dark) { now().draw(dark); }, above() { return now().above(); }
  };
}

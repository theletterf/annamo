/* A town far from its city has a world of its own, in public/towns/<id>/, counted in metres from the same point as the city's. ?place=<id> opens
   it; a city names its towns in FACTS.TOWNS. */
import * as FACTS from '#city/facts';

const asked = new URLSearchParams(globalThis.location?.search).get('place');
/** The town that is open, or null for the city itself. */
export const PLACE = asked && FACTS.TOWNS && Object.hasOwn(FACTS.TOWNS, asked) ? { id: asked, ...FACTS.TOWNS[asked] } : null;
/** Where the files of what is open lie. */
export const WORLD = PLACE ? `./towns/${PLACE.id}/` : './world/';

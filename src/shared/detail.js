import { STORE } from '#city/facts';
import { crash } from './crash.js';
import { wary } from './lighter.js';
import { slowLine } from './network.js';
// Pick once at startup. Rotation must not rebuild the city or change its population.
const kept = () => { try { return JSON.parse(localStorage.getItem(STORE + 'q')); } catch { return null; } };
const chosen = (...of) => of.find(q=>['high','low','mobile'].includes(q));
export function pickDetail(asked,stored,touch=false){
  return chosen(asked,stored) ?? (touch?'mobile':'high');
}
export function budget(width,height,cores,memory){
  const small=Math.min(width,height)<=360 || cores<=4 || memory<=4;
  return small
    ? {share:.66,cars:16,people:35,shadow:768,near:215,reach:.54}
    : {share:.70,cars:30,people:70,shadow:896,near:260,reach:.62};
}
const touch=globalThis.matchMedia?.('(pointer: coarse)').matches;
const address=new URLSearchParams(globalThis.location?.search), asked=address.get('q'), stored=kept();
/** Did somebody pick it, in the menu or the address? */
export const CHOSEN=!!chosen(asked,stored);
/** Did the last ride end in a fault (lighter.js)? A computer that is switched off also cuts a ride off, so there only a lost picture counts. */
const AFTER_FAULT=wary(touch && crash.cutOff) && !CHOSEN && !address.has('bench');
/** Does a computer draw as Lighter, because it lost the picture? */
export const SPARED=AFTER_FAULT && !touch;
export const DETAIL=SPARED ? 'low' : pickDetail(asked,stored,touch);
/** What a phone draws. main.js may still make it lighter (lighter.js) before the city is built. */
export const MOBILE=DETAIL==='mobile' ? budget(innerWidth,innerHeight,navigator.hardwareConcurrency,navigator.deviceMemory) : null;
/** Does a phone start with smaller pictures, because of a fault? `?lighter` shows how that looks. */
export const FAULT=!!MOBILE && (address.has('lighter') || AFTER_FAULT);
/** Does the start fetch only what it needs, because the line is slow? `?slow` shows how that looks, and the speed test never does. */
export const SLOW=address.has('slow') || !address.has('bench') && slowLine(globalThis.performance?.getEntriesByType?.('resource') ?? [],globalThis.navigator?.connection);
/** Does a phone take the pictures of half the size (tools/assets/small.py)? */
export const LEAN=!!MOBILE && (SLOW || FAULT);

// On a computer the picture may soften only as far as one dot for each dot of
// the page, so that nothing turns blurry. A screen that has no dots to spare
// gives up 15% at most.
export const floorScale = dpr => Math.min(.85, 1/Math.min(dpr||1,1.5));

export function pictureSize(w,h,dpr,adaptive,profile,dots=1){
  const ratio=Math.min(dpr||1,1.5);
  if(!profile) return {ratio:ratio*Math.max(floorScale(dpr),adaptive)*dots,scale:1};
  return {ratio:Math.min(ratio,Math.sqrt(1300000/(w*h))),scale:profile.share*Math.max(.75,adaptive)*dots};
}

// A surface in the sun must be looked up a little more than one dot of the
// shadow map off itself. Any closer it shades itself in a fine weave, which
// crawls over whatever moves.
export const clearance = (radius, size) => 1.3 * 2 * radius / size;

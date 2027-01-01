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

// What a device with time to spare draws on top (render/finer.js), level by level. A computer
// gets up to every dot of a Retina screen, or more dots than a plain screen has, which smooths
// edges. A phone gets more of its screen's dots; `smooth` adds smooth edges.
const FINER=[1,1.17,1.34], MOST_DOTS=9000000;
const PHONE_FINER=[null,{cap:1.5,dots:1700000,share:.85},{cap:2,dots:2400000,share:.85},{cap:2,dots:2400000,share:.85,smooth:true}];

export function pictureSize(w,h,dpr,adaptive,profile,dots=1,finer=0){
  const ratio=Math.min(dpr||1,1.5);
  if(!profile){
    // never fewer dots than usual, however large the screen
    const more=Math.max(1,Math.min(FINER[finer],Math.sqrt(MOST_DOTS/(w*h))/ratio));
    return {ratio:ratio*Math.max(floorScale(dpr),adaptive)*more*dots,scale:1};
  }
  const usual={ratio:Math.min(ratio,Math.sqrt(1300000/(w*h))),scale:profile.share*Math.max(.75,adaptive)*dots};
  const f=PHONE_FINER[finer];
  if(!f) return usual;
  return {ratio:Math.max(usual.ratio,Math.min(dpr||1,f.cap,Math.sqrt(f.dots/(w*h)))),scale:Math.max(profile.share,f.share)*dots};
}
export const smoothed=finer=>!!PHONE_FINER[finer]?.smooth;

// A surface in the sun must be looked up a little more than one dot of the
// shadow map off itself. Any closer it shades itself in a fine weave, which
// crawls over whatever moves.
export const clearance = (radius, size) => 1.3 * 2 * radius / size;

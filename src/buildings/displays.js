import {cityHour,moment,inhabited,restDay,homeActivity} from './business.js';
import { THREE } from '../shared/util.js';
import { ACROSS, DOWN, HOMES } from './homeRooms.js';
import { roomSheet } from './interiors.js';
import { later, oneColor } from '../shared/later.js';

// The pictures behind every shop window: the rooms, the same rooms without what
// stands in front, and how near each point is (see shopRooms.js, tools/assets/shop_rooms.py).
// Homes and offices have a sheet of their own (see homeRooms.js, tools/assets/home_rooms.py).
// None of it shows from the air, where the game starts. Until a sheet is here its rooms are plain and bare.
// Read on page load so adding or removing the parameter gives the same camera and seed.
const useShopGeometry = typeof location !== 'undefined' &&
  new URLSearchParams(location.search).get('barInterior') === 'geometry';
let occupants, sheets = null, homes = null;
const bare = oneColor(131, 112, 95), wall = oneColor(0, 0, 0);
const get = (n, stand, packed) => { const t = later('./' + n + '.webp', stand, 1, packed); if (stand !== wall) t.colorSpace = THREE.SRGBColorSpace; return t; };
const measure = (t, native) => { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.format = native ? THREE.RGBAFormat : THREE.RGFormat; return t; };
export function bringDisplays(native = false) {
  sheets = [get('shopRooms', bare, true), get('shopBehind', bare, true), measure(get('shopDepth', wall), native)];
  homes = [get('homeRooms', bare, true), measure(get('homeDepth', wall), native)];
  occupants = get('roomPeople', oneColor(0, 0, 0, 0));
}
/** Whether photographs stand behind the windows upstairs. Without those of the shops the drawn rooms are needed anyway. */
export const hasHomes = () => !!(sheets && homes);
function daily(shader){
  Object.assign(shader.uniforms,{uCityHour:cityHour,uRestDay:restDay,uHomeActivity:homeActivity,uMoment:moment,uPeople:{value:occupants??null},uBusy:occupants?inhabited:{value:0}});
}
export const showHomes = shader => { daily(shader); if (hasHomes()) ['uHomes', 'uHomesDepth'].forEach((n, i) => { shader.uniforms[n] = { value: homes[i] }; }); else shader.uniforms.uRooms = { value: roomSheet() }; };
export const hasDisplays = () => !!sheets;
export const showRooms = shader => { daily(shader); shader.uniforms.uShopGeometry = { value: Number(useShopGeometry) }; ['uDisplay', 'uDisplayBehind', 'uDisplayDepth'].forEach((n, i) => { shader.uniforms[n] = { value: sheets?.[i] ?? roomSheet() }; }); };
/** The same rooms for WebGPU (gpuWindows.js), which builds its shaders from nodes: the pictures, and how the sheet of homes is divided. Null without photographs. */
export function roomPhotos() {
  if (!hasHomes()) return null;
  const shader = { uniforms: {} }; showRooms(shader); showHomes(shader);
  return { U: shader.uniforms, ACROSS, DOWN, HOMES };
}

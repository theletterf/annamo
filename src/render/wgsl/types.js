/* What GLSL's kinds of numbers are called in WGSL, and how they turn into each other. */
const BASE={float:'f32',int:'i32',uint:'u32',bool:'bool'}, LETTER={float:'',int:'i',uint:'u',bool:'b'};
// A picture of depths, perhaps with several spots to a dot, is another kind of thing to WGSL.
const DEEP={depth:'texture_depth_2d',spots:'texture_depth_multisampled_2d'};
export const picture=(t,look)=>DEEP[look] ?? SAMPLED[t];
const SAMPLED={sampler2D:'texture_2d<f32>',sampler2DArray:'texture_2d_array<f32>',samplerCube:'texture_cube<f32>',sampler3D:'texture_3d<f32>'};

export const isSampler=t=>/^[iu]?sampler/.test(t);
export const isMatrix=t=>t.startsWith('mat');
export const isArray=t=>t.endsWith(']');
export const element=t=>t.slice(0,t.lastIndexOf('['));
/** How many numbers: 1 for a plain one, 0 for what is neither plain nor a vector. */
export function width(t){
  if(BASE[t]) return 1;
  const m=/^[iub]?vec([234])$/.exec(t);
  return m ? Number(m[1]) : 0;
}
export const scalar=t=>BASE[t] ? t : {v:'float',i:'int',u:'uint',b:'bool'}[t[0]];
export const vector=(s,n)=>n===1 ? s : `${LETTER[s]}vec${n}`;
/** Columns and rows of a matrix. */
export const shape=t=>{ const [,c,r]=/^mat(\d)(?:x(\d))?$/.exec(t); return [Number(c),Number(r??c)]; };

export function wgsl(t){
  if(isArray(t)) return `array<${wgsl(element(t))},${/\[(\d+)\]$/.exec(t)[1]}>`;
  if(SAMPLED[t]) return SAMPLED[t];
  if(BASE[t]) return BASE[t];
  if(isMatrix(t)){ const [c,r]=shape(t); return `mat${c}x${r}<f32>`; }
  const n=width(t);
  return n ? `vec${n}<${BASE[scalar(t)]}>` : `S_${t}`;
}

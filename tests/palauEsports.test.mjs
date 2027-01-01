import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// textures need a browser; here only the corners of the faces matter
const data = s => ({ url: 'data:text/javascript,' + encodeURIComponent(s), shortCircuit: true });
const kit = `export const GLASS=0,flat=(pts,n)=>({pts,n}),box=(...a)=>({pts:[a.slice(0,6)],n:[0]}),rod=(a,b)=>({pts:[a,b],n:[0]}),
  front=(a,b,c,d)=>{const w=Math.hypot(c-a,d-b);return{x:(a+c)/2,z:(b+d)/2,w,yaw:Math.atan2((d-b)/w,-(c-a)/w)}};
  export class Sheet{constructor(W,H){this.W=W;this.H=H}r(){return this}stone(){return this}stains(){return this}text(){return this}}`;
registerHooks({ resolve: (s, c, next) => s.endsWith('/kit.js') ? data(kit) : s.endsWith('/shapes.js') ? data('export const once=f=>{let v;return()=>v??=f()}') : next(s, c) });
const { palauEsports, RIM, WALL } = await import('../cities/barcelona/drawings/palauEsports.js');

test('the Palau d’Esports has no broken face, and its eave stands out beyond the wall', () => {
  let faces = 0; const sound = (...v) => { faces++; assert.ok(v.flat(3).every(Number.isFinite)); };
  palauEsports({ base: 5, add: (...g) => g.forEach(g => sound(g.pts, g.n)), put: (F, g, y) => g.forEach(g => sound(F.x, F.z, F.yaw, g.pts, y)), tri: (s, p, uv, n) => sound(p, uv, n) });
  assert.ok(faces > 500); RIM.forEach(([u, v], i) => assert.ok(Math.hypot(u - 5, v) > Math.hypot(WALL[i][0] - 5, WALL[i][1])));
});

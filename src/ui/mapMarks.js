import { METRO, TRAM, WORDS } from '#city/facts';
/* The marks on the little map and on the big one. */
/** A street's name as short as the map has it. */
export const short = n => WORDS.short.reduce((s, [a, b]) => s.replace(a, b), n);
/** The rider, seen from above. */
export const arrow = g => { g.beginPath(); g.moveTo(0, -13); g.lineTo(9, 10); g.lineTo(0, 5); g.lineTo(-9, 10); g.closePath(); g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#17181a'; g.fill(); };
export const dot = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
export function starMark(g, x, y, r, found) {
  g.save();
  g.translate(x, y);
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4 - Math.PI / 2, rad = i % 2 ? r * .44 : r;
    if (i) g.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else g.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  g.closePath();
  g.fillStyle = found ? '#ebb114' : '#9c8f81';
  g.strokeStyle = found ? '#3b2b04' : '#fff';
  g.lineWidth = Math.max(1.2, r * .22);
  g.fill(); g.stroke();
  g.restore();
}
export function pinMark(g, x, y, r, active) {
  g.save();
  g.translate(x, y);
  g.beginPath();
  g.arc(0, -r * 1.15, r * .78, Math.PI * .15, Math.PI * .85, true);
  g.lineTo(0, 0);
  g.closePath();
  g.fillStyle = active ? '#f0b418' : '#1c1815';
  g.strokeStyle = '#fff';
  g.lineWidth = Math.max(1.8, r * .22);
  g.fill(); g.stroke();
  g.fillStyle = active ? '#1c1815' : '#fff';
  dot(g, 0, -r * 1.15, r * .27);
  g.restore();
}
export function metroMark(g,x,y,r,tram=false) {
  g.save();
  g.translate(x,y);
  if(METRO.turned) g.rotate(Math.PI/4);
  g.fillStyle=tram?TRAM.mark:'#ce1425';g.fillRect(-r,-r,r*2,r*2);
  g.strokeStyle='white';g.lineWidth=r*.16;g.strokeRect(-r,-r,r*2,r*2);
  if(METRO.turned) g.rotate(-Math.PI/4);
  g.font='900 '+r*1.52+'px system-ui';g.fillStyle='white';
  g.textAlign='center';g.textBaseline='middle';g.fillText(tram?'T':'M',0,0);
  g.restore();
}
/** A place below ground: a green arch with an arrow down where one can go in, an empty brown one where there is only a sign. `out`: the way back up. */
export function siteMark(g, x, y, r, down, out = false) {
  g.save(); g.translate(x, y); g.beginPath(); g.moveTo(-r, r); g.lineTo(-r, 0); g.arc(0, 0, r, Math.PI, 0); g.lineTo(r, r); g.closePath();
  g.fillStyle = down ? out ? '#7a431c' : '#1f7a40' : '#f6efe2'; g.strokeStyle = down ? '#fff' : '#7a431c'; g.lineWidth = Math.max(1.5, r * .24); g.fill(); g.stroke();
  if (down) { if (out) { g.translate(0, r * .2); g.scale(1, -1); } g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-r * .5, r * .05); g.lineTo(r * .5, r * .05); g.lineTo(0, r * .65); g.closePath(); g.fill(); g.fillRect(-r * .15, -r * .5, r * .3, r * .6); }
  g.restore();
}
/** A museum: the front of a temple. */
export function museumMark(g, x, y, r) {
  g.save(); g.translate(x, y); g.fillStyle = '#6b3fa0'; g.strokeStyle = '#fff'; g.lineWidth = Math.max(1.5, r * .2); g.beginPath(); g.roundRect(-r, -r, 2 * r, 2 * r, r * .35); g.fill(); g.stroke();
  temple(g, r * .68, '#fff'); g.restore();
}
/** That front alone, `r` to each side. */
export function temple(g, r, color) {
  g.fillStyle = color; g.beginPath(); g.moveTo(-r, -r * .32); g.lineTo(0, -r); g.lineTo(r, -r * .32); g.closePath(); g.fill();
  for (const k of [-.68, -.23, .23, .68]) g.fillRect((k - .1) * r, -r * .2, r * .2, r * .82);
  g.fillRect(-r, r * .7, 2 * r, r * .26);
}
/** The way of a tour: a light edge under a strong line. */
export function wayLine(g, legs, at, w) {
  g.save(); g.lineCap = g.lineJoin = 'round';
  for (const [color, k] of [['#fffaf0', 1.9], ['#1f6fd6', 1]]) { g.strokeStyle = color; g.lineWidth = w * k; g.beginPath(); for (const l of legs) for (let i = 0; i < l.length; i += 2) { const [x, y] = at(l[i], l[i + 1]); if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); }
  g.restore();
}
export function stopMark(g, x, y, r, n, state) {
  g.save(); g.fillStyle = state === 'next' ? '#f0b418' : state === 'done' ? '#8d9aa8' : '#1f6fd6'; g.strokeStyle = '#fff'; g.lineWidth = r * .24; dot(g, x, y, r); g.stroke();
  g.fillStyle = state === 'next' ? '#1c1815' : '#fff'; g.font = `800 ${r * 1.15}px Jost, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, x, y + r * .05); g.restore();
}

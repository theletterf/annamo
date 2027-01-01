import { store } from '../shared/store.js';
/* How fast is the graphics card? Some of the picture is settled when the city is built, before anybody has ridden a metre, so the
   first visit takes a quick look. On Android the card has a name of its own, and the tables of detect-gpu say how it did in a
   benchmark. An iPhone calls every card "Apple GPU" and a computer has too many, so there a small drawing is timed. Neither knows
   how much memory there is nor what happens once the device is hot: the ride has the last word (Doubts). */
const KEPT = 'card';
/** Milliseconds for a million dots of the small drawing, above which a card is slow. One device is known: an iPhone took 1.04 ms and
    rode at 40 to 58 pictures a second with the usual picture. A phone may be half as slow again. The limit for computers is a guess
    on the same scale. The speed test (?bench) tells the number of a device, to set these right. */
export const LIMIT = { phone: 1.5, computer: 3 };
/** Pictures a second in the tables, below which an Android phone is slow. */
export const ENOUGH = 40;
/** So many times over the limit, there is no use in trying again. */
const HOPELESS = 2.5;
const SIDE = 512, PART = 20, MOST = 250; // dots along a side; milliseconds one timing should take, and all of them at most

const VERTEX = `#version 300 es
void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }`;
/** Reads a picture and reckons with it, about as much for each dot as a house front takes. */
const FRAGMENT = `#version 300 es
precision highp float; uniform sampler2D tex; uniform float turn; out vec4 color;
void main() {
  vec2 at = gl_FragCoord.xy / 97. + turn; vec4 sum = vec4(0.);
  for (int i = 0; i < 24; i++) {
    vec4 t = texture(tex, at);
    sum = sum * .93 + t * t.wzyx + vec4(sqrt(t.x + .1), t.yz * t.zx, .01);
    at = mat2(.8, .6, -.6, .8) * at + (t.xy - .5) * .3 + .17;
  }
  color = fract(sum) * .02;
}`;

/** Gives a function that draws the small picture `n` times over and says how many milliseconds that took. */
function drawing(gl) {
  const shader = (kind, source) => {
    const s = gl.createShader(kind);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    return s;
  };
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  const noise = new Uint8Array(256 * 256 * 4).map((_, i) => Math.imul(i + 1, 2654435761) >>> 24);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, noise);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.viewport(0, 0, SIDE, SIDE);
  // Each layer adds to the one below. An Apple card would skip whatever is covered.
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  const turn = gl.getUniformLocation(program, 'turn'), dot = new Uint8Array(4);
  return n => {
    const began = performance.now();
    for (let i = 0; i < n; i++) {
      gl.uniform1f(turn, i * .37);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot); // waits until all is drawn
    return performance.now() - began;
  };
}
/** Milliseconds for a million dots, from `draw(n)`: twice as many layers until they take long enough for the clock, then the best
    of three, since a card that was idle takes a moment to wake up. */
export function timed(draw) {
  let n = 1, took, spent = draw(1); // the first one still prepares the shader
  const run = () => { took = draw(n); spent += took; };
  run();
  while (took < PART && spent + took * 2 < MOST && n < 4096) { n *= 2; run(); }
  let best = took;
  for (let i = 0; i < 2 && spent + took < MOST; i++) { run(); best = Math.min(best, took); }
  return best / n / (SIDE * SIDE / 1e6);
}

/** What the tables say of an Android phone, or nothing if they do not know its card or do not come in time. */
async function lookUp(gl, patience = 2000) {
  const late = new Promise(done => { setTimeout(done, patience); });
  const found = import('./cardTables.js').then(({ ask }) => ask(gl)).catch(() => null);
  return fromTable(await Promise.race([found, late]));
}
/** What to remember of an answer of detect-gpu. */
export function fromTable(answer) {
  if (answer?.type === 'BLOCKLISTED') return { by: 'table', name: answer.gpu, value: 0, slow: true, settled: true };
  if (answer?.type !== 'BENCHMARK') return null;
  const { fps, gpu } = answer;
  return { by: 'table', name: gpu, value: fps, slow: fps < ENOUGH, settled: fps * HOPELESS < ENOUGH };
}
/** What to remember of a timing. */
export function fromTime(ms, phone) {
  const limit = phone ? LIMIT.phone : LIMIT.computer;
  return { by: 'time', value: +ms.toFixed(2), slow: ms > limit, settled: ms > limit * HOPELESS };
}

/** Looks at the card now, or says nothing where that fails. */
export async function lookAtCard(phone, agent = navigator.userAgent) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIDE;
  let gl;
  try {
    gl = canvas.getContext('webgl2', { antialias: false, depth: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    const known = /android/i.test(agent) ? await lookUp(gl) : null;
    if (known) return known;
    const draw = drawing(gl);
    return draw && fromTime(timed(draw), phone);
  } catch {
    return null;
  } finally {
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
/** What is known of the card, from the first visit or by looking now. */
export async function knownCard(phone) {
  let card = store.get(KEPT, null);
  if (!card && (card = await lookAtCard(phone))) store.set(KEPT, card);
  return card;
}
/** In words, for the speed test and `?gpu`. */
export function tell(card) {
  if (!card) return 'Quick look at the card: no answer';
  const how = card.by === 'table' ? `${card.name}, ${card.value} pictures a second in the tables` : `${card.value} ms for a million dots`;
  return `Quick look at the card: ${how}, ${card.slow ? 'slow' : 'fast enough'}`;
}

const LOOK = 1.2, SMOOTH = .0178, BEHIND = .025, GOOD = 600, BAD = 60; // seconds: how long to look, how long a frame takes, how long before the next start changes
/** The ride has the last word. After a minute well behind, with everything given up that can be, the next start is lighter. After ten even
    minutes with nothing held back the next start is a full one, once: if that goes wrong, it stays lighter for good. */
export class Doubts {
  sum = 0; n = 0; good = 0; bad = 0;
  constructor(card, keep = c => store.set(KEPT, c)) { this.card = card ?? store.get(KEPT, null) ?? { by: 'ride', value: 0, slow: false, settled: false }; this.slow = this.card.slow; this.keep = keep; this.done = false; }
  /** One frame of `raw` seconds. `roomy`: sharp, and the street is full; `spent`: there is nothing left to give up. */
  step(raw, roomy, spent) {
    if (this.done || raw > .12) return; // a hitch, or a pause
    this.sum += raw; this.n++;
    if (this.sum < LOOK) return;
    const mean = this.sum / this.n;
    this.sum = this.n = 0;
    if (mean < SMOOTH && roomy) { this.good += LOOK; this.bad = 0; }
    else if (mean >= BEHIND && spent) this.bad += LOOK;
    if (this.slow ? !this.card.settled && this.good >= GOOD : this.bad >= BAD) this.turn();
  }
  turn() {
    this.done = true; // the city is built anew only with the next start
    this.keep({ ...this.card, slow: !this.slow, settled: this.card.settled || this.slow });
  }
}

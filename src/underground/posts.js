import { THREE, box, canvas, merge } from '../shared/util.js';
import { temple } from '../ui/mapMarks.js';
import { night } from '../render/night.js';
/* The brown signs in the street that say there is something below, or a museum to enter. They stand only while one is near. */
const SEEN = 150, WIDE = 1.5, HIGH = .6, UP = 2.05, BROWN = '#5f3a20', SPLIT = 16;
/** The name in one line or two. */
function lines(name) {
  if (name.length <= SPLIT) return [name];
  const words = name.split(' '), spread = k => Math.abs(words.slice(0, k).join(' ').length - words.slice(k).join(' ').length);
  let cut = 1;
  for (let k = 2; k < words.length; k++) if (spread(k) < spread(cut)) cut = k;
  return [words.slice(0, cut).join(' '), words.slice(cut).join(' ')].filter(Boolean);
}
/** An arch with steps down. */
function arch(g) {
  g.fillStyle = '#f5f3ec'; g.beginPath(); g.moveTo(40, 196); g.lineTo(40, 118); g.arc(85, 118, 45, Math.PI, 0); g.lineTo(130, 196); g.closePath(); g.fill();
  g.fillStyle = BROWN; for (let i = 0; i < 4; i++) g.fillRect(52 + i * 17, 122 + i * 17, 17 * (4 - i), 9);
}
function face({ sign: name, museum }) {
  const c = canvas(640, 256), g = c.getContext('2d'), rows = lines(name);
  g.fillStyle = '#f5f3ec'; g.fillRect(0, 0, 640, 256); g.fillStyle = BROWN; g.beginPath(); g.roundRect(8, 8, 624, 240, 16); g.fill();
  if (museum) { g.save(); g.translate(85, 130); temple(g, 52, '#f5f3ec'); g.restore(); } else arch(g);
  g.fillStyle = '#f5f3ec'; g.textBaseline = 'middle'; g.font = '700 62px Arial, Helvetica, sans-serif'; rows.forEach((t, i) => g.fillText(t, 158, 130 + (i - (rows.length - 1) / 2) * 76, 456));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
export function makePosts({ scene, ground, places }) {
  const up = new Map(); let bare = null;
  function raise(p) {
    const [x, z, yaw] = p.post, map = face(p), g = new THREE.Group(), paint = new THREE.MeshStandardMaterial({ map, roughness: .55, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0 });
    bare ??= { geo: merge([box(.07, UP + HIGH, .07, -.5, (UP + HIGH) / 2, 0, '#70767a'), box(.07, UP + HIGH, .07, .5, (UP + HIGH) / 2, 0, '#70767a')]), mat: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .3, roughness: .6 }) };
    const poles = new THREE.Mesh(bare.geo, bare.mat), board = new THREE.PlaneGeometry(WIDE, HIGH); poles.castShadow = true; g.add(poles);
    for (const s of [1, -1]) { const m = new THREE.Mesh(board, paint); m.position.set(0, UP + HIGH / 2, s * .05); m.rotation.y = s > 0 ? 0 : Math.PI; g.add(m); }
    g.position.set(x, ground.height(x, z), z); g.rotation.y = yaw; scene.add(g); g.updateMatrixWorld(true);
    up.set(p, { paint, down() { g.removeFromParent(); board.dispose(); map.dispose(); paint.dispose(); } });
  }
  return { step(x, z) {
    for (const p of places) {
      const d = Math.hypot(p.post[0] - x, p.post[1] - z), there = up.get(p);
      if (there && d > SEEN * 1.2) { there.down(); up.delete(p); }
      else if (!there && d < SEEN && ground.known(p.post[0], p.post[1])) raise(p);
    }
    for (const { paint } of up.values()) paint.emissiveIntensity = .2 * night.value;
  } };
}

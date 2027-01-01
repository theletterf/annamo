import { THREE, canvas } from '../shared/util.js';
import { H } from '../shared/land.js';
import { dates } from './plans.js';
/* The names of places over their plans, seen through the houses of today. They hang at three heights, so that neighbours do not cover each other. */
const SEEN = 420, MOST = 7, UP = 10, STEP = 6, W = 768, TALL = 176;
function board(p) {
  const c = canvas(W, TALL), g = c.getContext('2d'), name = '700 68px Jost, system-ui, sans-serif', small = '500 46px Jost, system-ui, sans-serif';
  g.font = name; const a = g.measureText(p.name).width; g.font = small; const wide = Math.min(W, Math.max(a, g.measureText(dates(p)).width) + 56);
  g.fillStyle = '#2b1a12e0'; g.beginPath(); g.roundRect((W - wide) / 2, 4, wide, TALL - 8, 30); g.fill();
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff6e6'; g.font = name; g.fillText(p.name, W / 2, 62, W - 50);
  g.fillStyle = '#f0c46a'; g.font = small; g.fillText(dates(p), W / 2, 128, W - 50);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function makeLabels(scene) {
  const up = new Map();
  function down(p) { const s = up.get(p); s.removeFromParent(); s.material.map.dispose(); s.material.dispose(); up.delete(p); }
  return {
    clear() { for (const p of [...up.keys()]) down(p); },
    /** The nearest few. They stay the same size on screen from some way off, so that they can be read. `bright`: how light the scene is. */
    step(places, { x, y, z }, bright) {
      const far = p => Math.hypot(p.x - x, p.z - z), near = places.filter(p => far(p) < SEEN).sort((a, b) => far(a) - far(b)).slice(0, MOST);
      for (const p of [...up.keys()]) if (!near.includes(p)) down(p);
      for (const p of near) {
        let s = up.get(p);
        if (!s) {
          s = new THREE.Sprite(new THREE.SpriteMaterial({ map: board(p), depthTest: false, depthWrite: false, transparent: true, fog: false }));
          s.renderOrder = 20; s.position.set(p.x, H(p.x, p.z) + UP + places.indexOf(p) % 3 * STEP, p.z); s.matrixAutoUpdate = false; s.name = 'history'; scene.add(s); up.set(p, s);
        }
        const size = Math.max(11, Math.hypot(far(p), s.position.y - y) * .27);
        s.scale.set(size, size * TALL / W, 1); s.material.opacity = Math.min(1, (SEEN - far(p)) / 80); s.material.color.setScalar(bright);
        s.updateMatrix(); s.updateMatrixWorld(true);
      }
    }
  };
}

import { MOBILE, floorScale, pictureSize } from '../shared/detail.js';
import { RETRO, blockSize } from './retro.js';

/** The size of the picture: that of the window, times what the device can draw. `dots()` is a fixed number of dots, for the speed test. */
export function makeViewSize({ renderer, view, cam, post, pace, finer, opt, dots }) {
  let pending = false, height = 1, zoom = 1;
  function fit() {
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight);
    pace.min = MOBILE ? .5 : floorScale(devicePixelRatio);
    const { ratio, scale } = pictureSize(w, h, devicePixelRatio, opt.adapt ? pace.scale : 1, MOBILE, dots(), opt.adapt ? finer?.level ?? 0 : 0);
    // the 1990s look takes big square dots of its own, whatever sharpness is asked for
    const old = RETRO && 1 / blockSize(Math.min(w, h) * devicePixelRatio) * devicePixelRatio;
    const output = old || (post?.resize ? ratio : ratio * scale) * zoom;
    if (old) view.style.imageRendering = 'pixelated';
    if (renderer.getPixelRatio() !== output) renderer.setPixelRatio(output);
    if (view.width !== Math.floor(w * output) || view.height !== Math.floor(h * output)) renderer.setSize(w, h, false);
    height = Math.max(1, Math.floor(h * (old || ratio * scale * zoom)));
    post?.resize?.(scale);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
  }
  const later = () => { pending = true; };
  addEventListener('resize', later);
  fit();
  return {
    /** How many dots high the city is drawn. */
    get height() { return height; },
    /** The debug panel's share of the usual number of dots across. */
    zoom(k) { zoom = k; pending = true; },
    /** Asks for a new size with the next picture. */
    later,
    /** Right before a picture: resizing clears what was drawn. */
    settle() {
      if (!pending) return;
      fit();
      pending = false;
    }
  };
}

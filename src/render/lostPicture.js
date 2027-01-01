/* The browser may take the 3D picture away, as a phone short of memory does, or any browser whose graphics driver breaks down.
   Mostly it gives it back at once, but empty. Much of what was on the graphics card is no longer kept here (later.js), so the page
   then loads anew. Chrome does not give it back when it is lost twice within a minute or so: it refuses 3D to the page, also when
   the page loads itself again, until one presses the browser's own reload button. */
export const NO_3D = 'The browser has stopped the 3D graphics of this page. To go on, reload the page with the browser’s own button.';
const WAIT = 5000; // ms to wait for the picture to come back

/** Listens on `canvas` and calls `lost()`, then `back()` when there can be a picture again, or `gone()` when it stays away
    while somebody looks at the page. */
export function watchPicture(canvas, { lost, back, gone }, page = document) {
  let timer = 0;
  const wait = () => {
    clearTimeout(timer);
    // A phone may keep it until one returns to the page.
    if (page.visibilityState === 'visible') timer = setTimeout(gone, WAIT);
  };
  canvas.addEventListener('webglcontextlost', () => {
    lost();
    page.addEventListener('visibilitychange', wait);
    wait();
  });
  // Ahead of three.js (`true`), which would otherwise draw with what is gone and stop the game on an error.
  canvas.addEventListener('webglcontextrestored', e => {
    e.stopImmediatePropagation();
    clearTimeout(timer);
    page.removeEventListener('visibilitychange', wait);
    back();
  }, true);
}

/** The name of the graphics card, where the browser tells. */
export function cardName(gl) {
  try {
    const more = gl.getExtension('WEBGL_debug_renderer_info');
    return gl.getParameter(more ? more.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '';
  } catch { return ''; }
}

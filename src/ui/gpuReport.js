import { paint, refused } from '../render/shaderTrouble.js';

/** `?gpu`: what the graphics card can do and what it refused, on the screen, for phones whose console nobody can open. */
export function gpuReport(renderer, version, card) {
  const gl = renderer.getContext(), box = document.createElement('pre'), errors = new Set(), info = gl.getExtension('WEBGL_debug_renderer_info');
  box.id = 'gpuReport';
  box.style.cssText = 'position:fixed;z-index:99;inset:auto 0 0 0;max-height:50%;overflow:auto;margin:0;padding:10px;background:#000d;color:#fff;font:12px/1.4 monospace;white-space:pre-wrap;overflow-wrap:anywhere;user-select:text;-webkit-user-select:text';
  document.body.append(box);
  const limits = ['MAX_TEXTURE_IMAGE_UNITS', 'MAX_COMBINED_TEXTURE_IMAGE_UNITS', 'MAX_VARYING_VECTORS', 'MAX_FRAGMENT_UNIFORM_VECTORS', 'MAX_VERTEX_UNIFORM_VECTORS', 'MAX_ARRAY_TEXTURE_LAYERS'].map(k => `${k} ${gl.getParameter(gl[k])}`);
  const show = () => {
    for (let e; !gl.isContextLost() && (e = gl.getError()) && errors.size < 9;) errors.add(e);
    box.textContent = [`Version ${version}`, navigator.userAgent, String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)), card, ...limits,
      `House paint ${paint.level} (0 is the full one)`, `WebGL errors: ${[...errors].join(', ') || 'none'}`, `Refused shaders: ${refused.length || 'none'}`, ...refused.map(r => r.slice(0, 600))].join('\n');
  };
  show();
  setInterval(show, 2000);
}

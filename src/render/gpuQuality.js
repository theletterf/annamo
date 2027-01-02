import { MOBILE } from '../shared/detail.js';

const CUT = Math.cos(Math.PI / 10);
const baseline = new URLSearchParams(globalThis.location?.search).has('gpuBaseline');

export function gpuQuality(renderer) {
  return !!renderer.isWebGPURenderer && !MOBILE && !baseline;
}

/** Preserve the old probe's fade rate when each level is visited less often. */
export function probeBlend(levels, frame) {
  return { level: frame % levels, share: 1 - .83 ** (levels / 2) };
}

/** A camera cut cannot reuse history from the other side of a fast turn. */
export function historyCut(oldDirection, direction) {
  return oldDirection.dot(direction) < CUT;
}

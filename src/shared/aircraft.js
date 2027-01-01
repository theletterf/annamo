// Powered aircraft share vertical takeoff, controls and return to launch.
export const powered = id => id === 'drone' || id === 'vortex';
export const MAX_VORTEX = 250 / 3.6;
export const CRUISE_VORTEX = 150 / 3.6;

// Use street-level detail through cruise speed, including a high hover.
// Only boosted flight needs to skip street builds at altitude.
export function streamingHeight(me) {
  return me.travel === 'vortex' && Math.abs(me.v) > CRUISE_VORTEX
    ? Math.min(me.h, me.clearance ?? me.h) : 0;
}

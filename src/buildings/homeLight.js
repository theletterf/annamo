import {hoursGLSL} from './business.js';
export const homeLightGLSL = `
${hoursGLSL}
uniform float uMoment,uHomeActivity;
// Independent channels for occupancy, bulb colour, decor and curtains.
vec4 household(float seed) {
  vec4 p=fract((seed+.17)*vec4(31.73,59.29,17.41,89.83));
  return fract(p*(p.wxyz+3.71));
}
vec3 homeLight(float seed) {
  vec4 h=household(seed);
  // Close to one another, so that a house at night does not look like a patchwork.
  vec3 bulb=h.y<.35 ? vec3(1.,.67,.41) : h.y<.75 ? vec3(1.,.75,.51)
            : h.y<.96 ? vec3(1.,.84,.66) : vec3(.70,.80,1.);
  float evening=smoothstep(16.,21.,uCityHour)*(1.-smoothstep(22.,24.,uCityHour));
  float morning=smoothstep(5.,8.,uCityHour)*(1.-smoothstep(8.,11.,uCityHour));
  float awake=uHomeActivity>=0. ? uHomeActivity : .09+.59*evening+.32*morning;
  return h.x<awake ? bulb*(.5+1.35*h.z) : vec3(.014,.019,.031);
}
`;

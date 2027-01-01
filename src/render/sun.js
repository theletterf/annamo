import {MOBILE,clearance} from '../shared/detail.js';
import { THREE } from '../shared/util.js';

// Keep Three's PCF and shadow casters. The second directional light supplies
// only a depth map. Fade into the wide map over the outer 20% of the inset.
function installInset() {
  const chunks = THREE.ShaderChunk;
  const source = chunks.lights_fragment_begin;
  if (source.includes('bcnInset')) return;
  const sample = source.match(/directLight\.color \*= .*getShadow\( directionalShadowMap.*;/)?.[0];
  const direct = source.match(/directionalLight = directionalLights\[ i \];[\s\S]*?RE_Direct\( directLight,.*?\);/)?.[0];
  if (!sample || !direct) throw Error('Unsupported Three directional shadow shader');
  // Three unrolls this loop and treats even a black directional light as
  // visible. The inset has already been sampled for the sun. Skip its own
  // PCF lookup and BRDF, but still handle scenes with two real lights.
  const lit = direct.replace(sample, `
    #if NUM_DIR_LIGHT_SHADOWS == 2 && UNROLLED_LOOP_INDEX == 0
      if (receiveShadow && directLight.visible && all(equal(directionalLights[1].color, vec3(0.)))) {
        vec3 insetCoord = vDirectionalShadowCoord[1].xyz / vDirectionalShadowCoord[1].w;
        vec2 insetEdge = abs(insetCoord.xy - .5);
        float bcnInset = 1. - smoothstep(.40,.49,max(insetEdge.x,insetEdge.y));
        float nearVisibility = 1., farVisibility = 1.;
        DirectionalLightShadow inset = directionalLightShadows[1];
        if (bcnInset > 0.) nearVisibility = getShadow(directionalShadowMap[1],
          inset.shadowMapSize, inset.shadowIntensity, inset.shadowBias,
          inset.shadowRadius, vDirectionalShadowCoord[1]);
        if (bcnInset < 1.) farVisibility = getShadow(directionalShadowMap[0],
          directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity,
          directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius,
          vDirectionalShadowCoord[0]);
        directLight.color *= mix(farVisibility, nearVisibility, bcnInset);
      } else {
        ${sample}
      }
    #else
      ${sample}
    #endif
  `);
  chunks.lights_fragment_begin = source.replace(direct, `
    #if NUM_DIR_LIGHT_SHADOWS == 2 && UNROLLED_LOOP_INDEX == 1
      if (any(notEqual(directionalLights[1].color, vec3(0.)))) {
    #endif
    ${lit}
    #if NUM_DIR_LIGHT_SHADOWS == 2 && UNROLLED_LOOP_INDEX == 1
      }
    #endif
  `);
}

/** `native`: for WebGPU, which looks the two maps up its own way, see twoMaps in gpuPost.js. */
export function daylight(scene, high, native = false) {
  function cascade(radius, size, intensity, bias, normalBias) {
    const light = new THREE.DirectionalLight(0xffffff, intensity);
    light.castShadow = true;
    const shadow = light.shadow;
    shadow.mapSize.setScalar(size);
    if (high && !native) {
      // WebGL PCF reads only the depth attachment. Keep Three's full depth
      // precision and comparison filter, but give its unused colour one byte
      // per texel instead of four (39 MiB saved across the two maps).
      const depthTexture = new THREE.DepthTexture(size, size, THREE.UnsignedIntType);
      depthTexture.compareFunction = THREE.LessEqualCompare;
      depthTexture.minFilter = depthTexture.magFilter = THREE.LinearFilter;
      shadow.map = new THREE.WebGLRenderTarget(size, size, { format: THREE.RedFormat, depthTexture });
    }
    Object.assign(shadow.camera, {
      left: -radius, right: radius, top: radius, bottom: -radius, near: 10, far: 620
    });
    shadow.camera.updateProjectionMatrix();
    shadow.bias = bias;
    shadow.normalBias = normalBias;
    shadow.radius = 1.35;
    scene.add(light, light.target);
    return light;
  }

  const sun = MOBILE
    ? cascade(45, MOBILE.shadow, 6, -.00016, clearance(45, MOBILE.shadow))
    : cascade(high ? 130 : 75, high ? 3072 : 2048, 6, -.00016, .046);
  if (high && !native) installInset();
  const inset = high && cascade(27, 2048, 0, -.000045, .016);
  if (inset) { sun.userData.wide = true; sun.userData.inset = inset; inset.visible = !native; } // the close map lies inside this one, see picture.js
  const x = new THREE.Vector3(), y = new THREE.Vector3(), center = new THREE.Vector3();
  function follow(p, dir, ahead) {
    // Snap in the light's image plane so a stationary building keeps its texels.
    x.set(dir.z, 0, -dir.x).normalize();
    y.crossVectors(dir, x);
    function move(light) {
      const radius = light.shadow.camera.right, step = 2 * radius / light.shadow.mapSize.x;
      center.set(p.x + ahead[0] * radius * .42, p.y, p.z + ahead[1] * radius * .42);
      for (const axis of [x, y]) {
        const d = center.dot(axis);
        center.addScaledVector(axis, Math.round(d / step) * step - d);
      }
      light.target.position.copy(center);
      light.position.copy(center).addScaledVector(dir, 330);
    }
    move(sun);
    if (inset) move(inset);
  }
  return { sun, follow };
}

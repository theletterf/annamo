import { MOBILE } from '../shared/detail.js';
import * as THREE from 'three';

/* Late afternoon over the old city: a sky without pictures, the sun with its shadows round the rider, and the haze. */
const SUN = new THREE.Vector3(-.62, .5, .42).normalize(), HAZE = '#d9c9ad', REACH = MOBILE ? 60 : 95;

export function makeAir(scene, renderer) {
  const haze = new THREE.Color(HAZE), time = { value: 0 };
  scene.fog = new THREE.FogExp2(haze, MOBILE ? .00115 : .00085);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: SUN }, haze: { value: haze }, time },
    vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z=gl_Position.w; }',
    fragmentShader: `varying vec3 d; uniform vec3 sun,haze; uniform float time;
      float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec3 v=normalize(d); float y=max(v.y,0.),m=max(dot(v,sun),0.); vec3 c=mix(haze,vec3(.2,.4,.72),pow(smoothstep(0.,.62,y),.62)); c+=vec3(1.,.72,.4)*(pow(m,9.)*.2+pow(m,90.)*.35)+vec3(1.,.95,.85)*smoothstep(.9996,.9999,m)*8.;
        vec2 p=v.xz/(y+.2)*1.5+time*.004; float f=noise(p)*.5+noise(p*2.1+3.)*.28+noise(p*4.5+7.)*.15+noise(p*9.)*.07; float cloud=smoothstep(.5,.78,f)*smoothstep(.03,.25,y)*.75; c=mix(c,mix(vec3(.72,.66,.62),vec3(1.05,.97,.88),smoothstep(.45,.9,f+m*.2)),cloud);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  dome.frustumCulled = false; dome.renderOrder = 10;
  const light = new THREE.DirectionalLight('#ffe2b4', 3.6), { shadow } = light;
  light.castShadow = true;
  shadow.mapSize.setScalar(MOBILE ? 1024 : 2048);
  Object.assign(shadow.camera, { left: -REACH, right: REACH, top: REACH, bottom: -REACH, near: 10, far: 520 });
  shadow.bias = -.0011; shadow.normalBias = MOBILE ? .2 : .16;
  scene.add(dome, light, light.target, new THREE.HemisphereLight('#c9d8ee', '#b39a7a', 2.1));
  renderer.shadowMap.enabled = true;
  const x = new THREE.Vector3(SUN.z, 0, -SUN.x).normalize(), y = new THREE.Vector3().crossVectors(SUN, x), at = new THREE.Vector3();
  return {
    haze, time,
    /** The sky goes along with the eye, the shadows with the rider, in steps of one dot so that they do not crawl. */
    follow(eye, { x: px, y: py, z: pz, yaw }) {
      dome.position.copy(eye);
      at.set(px + Math.sin(yaw) * REACH * .45, py, pz - Math.cos(yaw) * REACH * .45);
      const dot = 2 * REACH / shadow.mapSize.x;
      for (const axis of [x, y]) { const d = at.dot(axis); at.addScaledVector(axis, Math.round(d / dot) * dot - d); }
      light.target.position.copy(at);
      light.position.copy(at).addScaledVector(SUN, 260);
    }
  };
}

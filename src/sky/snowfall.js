import * as THREE from 'three';

/** Falling flakes: one draw, a box of soft dots that travels with the eye and sways on the way down. */
export function makeSnowfall(scene, hi) {
  const N = hi ? 7000 : 2600, box = [34, 18, 34], g = new THREE.InstancedBufferGeometry(), seed = new Float32Array(N * 4);
  for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1,-1,0, 1,-1,0, 1,1,0, -1,1,0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4));
  const U = { uEye: { value: new THREE.Vector3() }, uDrift: { value: new THREE.Vector3() }, uTone: { value: new THREE.Color() }, uTime: { value: 0 }, uPx: { value: 500 }, uView: { value: new THREE.Vector2(1, 1) }, uDry: { value: 0 },
    // The bus or tram one sits in: each piece's middle, heading, half width and half length, and floor height.
    uCab: { value: Array.from({ length: 5 }, () => new THREE.Vector4()) }, uCabS: { value: Array.from({ length: 5 }, () => new THREE.Vector3()) } };
  const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, vertexShader: `attribute vec4 seed; uniform vec3 uEye,uDrift; uniform vec2 uView; uniform float uTime,uPx,uDry; uniform vec4 uCab[5]; uniform vec3 uCabS[5]; varying float vA; varying vec2 vQ;
    void main(){ vQ=position.xy; vec3 B=vec3(${box.map(v => v.toFixed(1)).join()}); vec3 fall=uDrift*(.75+.5*seed.w);
      fall.x+=sin(uTime*(.7+seed.w)+seed.y*40.)*.28; fall.z+=cos(uTime*(.6+seed.x)+seed.w*40.)*.28;
      vec3 p=mod(seed.xyz*B+fall-uEye,B)-B*.5+uEye; float d=length(p-uEye), size=uPx*(.034+.05*seed.w*seed.w)/max(d,.1);
      vA=min(1.,size*.55+.2)*smoothstep(.5+uDry,1.6+uDry*.8,d)*(1.-smoothstep(12.,17.,d));
      for(int i=0;i<5;i++){ vec2 c=p.xz-uCab[i].xy; if(uCabS[i].x>0. && abs(c.x*uCab[i].w-c.y*uCab[i].z)<uCabS[i].x && abs(c.x*uCab[i].z+c.y*uCab[i].w)<uCabS[i].y && p.y<uCabS[i].z+2.8) vA=0.; }
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); gl_Position.xy+=vQ*clamp(size,2.,18.)/uView*gl_Position.w; }`,
    fragmentShader: `uniform vec3 uTone; varying float vA; varying vec2 vQ; void main(){ float a=vA*(1.-smoothstep(.45,1.,length(vQ))); if(a<.01) discard; gl_FragColor=vec4(uTone,a*.85);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 20; o.visible = false; scene.add(o);
  return { mesh: o,
    /** No flake falls inside these: [x, z, yaw, half width, half length, floor]. */
    set roofs(list) { U.uCabS.value.forEach((v, i) => { const r = list[i]; v.set(r?.[3] ?? 0, r?.[4] ?? 0, r?.[5] ?? 0); if (r) U.uCab.value[i].set(r[0], r[1], Math.sin(r[2]), Math.cos(r[2])); }); },
    /** Under a roof no flake falls close by. */
    set dry(on) { U.uDry.value = on ? 1.3 : 0; },
    step(dt, much, me, cam, haze, dark, height, gust = 0) {
      o.visible = much > .02; if (!o.visible) return;
      g.instanceCount = Math.ceil(N * much);
      const drift = U.uDrift.value;
      // A rider sees the flakes come at them. Kept small, or they would jitter after a long snowfall.
      drift.x += dt * (.35 + gust - Math.sin(me.yaw) * me.v * .25); drift.y -= dt * 1.15; drift.z += dt * (.2 + gust * .4 + Math.cos(me.yaw) * me.v * .25);
      drift.set(drift.x % 3400, drift.y % 1800, drift.z % 3400);
      U.uTime.value = (U.uTime.value + dt) % 600;
      U.uEye.value.copy(cam.position);
      U.uTone.value.copy(haze).multiplyScalar(.7).addScalar(.62 - dark * .42);
      U.uPx.value = height / (2 * Math.tan(cam.fov * Math.PI / 360)); U.uView.value.set(height * cam.aspect, height);
    } };
}

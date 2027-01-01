import { THREE, merge, tint, box, rod } from '../shared/util.js';
import { H } from '../shared/land.js';
import { night } from '../render/night.js';
import * as FACTS from '#city/facts';
/* The airport: parked planes, the control tower, the lights along the runways, and now and then a plane coming in or leaving, from
   world/airport.json (cities/barcelona/tools/airport.py). The ground itself wears the aerial photograph (portGround.js). The tower and the parked planes,
   their bodies and engines, stop whoever runs into them; one passes under the wings. The planes in the air do not. */
const FAR = 9000; // metres from the middle of the airfield beyond which none of it is drawn
const WHITE = '#e9ebec', GREY = '#9ba1a6', DARK = '#2b3036';

/** A flat slab between four points [x, z] of the plan, `t` thick at height y. */
function slab(points, y, t, color) {
  const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y, 0);
  g.deleteAttribute('uv'); return tint(g.index ? g.toNonIndexed() : g, color);
}
/** An airliner one metre long, its nose towards +z, its wheels on the ground: what is white, and what takes the paint. */
function airliner() {
  const tube = (r0, r1, l, y, z, color) => tint(new THREE.CylinderGeometry(r1, r0, l, 12, 1, true).rotateX(Math.PI / 2).translate(0, y, z), color);
  const Y = .11, body = [tube(.052, .052, .66, Y, 0, WHITE), tube(.052, .012, .12, Y, .39, WHITE), tube(.012, .052, .2, Y + .004, -.43, WHITE)], paint = [];
  for (const s of [-1, 1]) {
    body.push(slab([[0, .1], [s * .46, -.12], [s * .46, -.16], [0, -.07]], Y - .03, .012, GREY));
    body.push(slab([[0, -.36], [s * .17, -.46], [s * .17, -.49], [0, -.45]], Y + .012, .008, WHITE));
    paint.push(tube(.026, .028, .1, Y - .055, .045, WHITE).translate(s * .15, 0, 0));
    body.push(box(.012, .075, .012, s * .05, .037, -.04, DARK));
  }
  body.push(box(.01, .08, .01, 0, .04, .34, DARK), box(.07, .012, .02, 0, Y + .038, .385, DARK));
  const fin = new THREE.Shape([[-.34, 0], [-.47, .17], [-.52, .17], [-.48, 0]].map(([z, y]) => new THREE.Vector2(z, y)));
  const g = new THREE.ExtrudeGeometry(fin, { depth: .012, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(.006, Y + .03, 0);
  g.deleteAttribute('uv'); paint.push(tint(g.index ? g.toNonIndexed() : g, WHITE));
  const flat = l => merge(l.map(q => { q.deleteAttribute('uv'); return q.index ? q.toNonIndexed() : q; }));
  return { body: flat(body), paint: flat(paint) };
}
/** What stops one of a parked plane, in lengths of it from its middle: the body and the two engines, as [x0, z0, x1, z1]. */
const HULL = [[-.052, -.5, .052, .45], [-.178, -.005, -.122, .095], [.122, -.005, .178, .095]];
function walls(solid, { planes, tower: [tx, tz, high] }) {
  const loop = (p, more) => p.forEach(([a, b], i) => { const [c, d] = p[(i + 1) % p.length]; solid.push(Object.assign([a, b, c, d], more), 'airport'); });
  for (const [x, z, yaw, length] of planes) {
    const c = Math.cos(yaw) * length, s = Math.sin(yaw) * length;
    for (const [x0, z0, x1, z1] of HULL) loop([[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([u, v]) => [x + u * c + v * s, z - u * s + v * c]));
  }
  const y = H(tx, tz);
  loop(Array.from({ length: 12 }, (_, i) => [tx + 6 * Math.cos(i * Math.PI / 6), tz + 6 * Math.sin(i * Math.PI / 6)]), { lo: y - 1, hi: y + high });
}
/** The control tower: a shaft that widens into the glazed room on top. */
function tower([x, z, high]) {
  const y = H(x, z), ring = (r0, r1, a, b, color) => tint(new THREE.CylinderGeometry(r1, r0, b - a, 16).translate(x, y + (a + b) / 2, z), color);
  return [ring(6, 4.2, -1, high - 12, '#d9d8d2'), ring(4.2, 9, high - 12, high - 8, '#d9d8d2'), ring(8.4, 9.8, high - 8, high - 3, '#33505e'),
    ring(10.4, 10.4, high - 3, high - 1.8, '#e8e7e2'), rod([x, y + high - 2, z], [x, y + high + 6, z], .25, '#7d8287', .1, 6)];
}
/** Lamps along both edges of every runway, seen by night: white, and yellow over its last stretch. */
function lamps(runways) {
  const at = [], color = [];
  for (const [line, width] of runways) {
    const a = line[0], b = line[line.length - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    for (let s = 0; s <= l; s += 60) for (const side of [-1, 1]) {
      const x = a[0] + u[0] * s - u[1] * side * width / 2, z = a[1] + u[1] * s + u[0] * side * width / 2;
      at.push(x, H(x, z) + .5, z); color.push(1, .93, Math.min(s, l - s) < 300 ? .25 : .82);
    }
  }
  // Each a small square, as wide from afar as from near: WebGPU draws no points wider than one dot.
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(at), 3)); g.setAttribute('color', new THREE.InstancedBufferAttribute(new Float32Array(color), 3)); g.instanceCount = at.length / 3;
  g.boundingSphere = new THREE.Sphere().setFromPoints(Array.from({ length: at.length / 3 }, (_, i) => new THREE.Vector3().fromArray(at, i * 3)));
  const uView = { value: new THREE.Vector2(1, 1) }, look = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });
  look.onBeforeCompile = q => {
    q.uniforms.uView = uView;
    q.vertexShader = 'attribute vec3 at; uniform vec2 uView;\n' + q.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=at;').replace('#include <project_vertex>', '#include <project_vertex>\ngl_Position.xy+=position.xy*3.5/uView*gl_Position.w;');
  };
  look.customProgramCacheKey = () => 'runway lamps';
  const m = new THREE.Mesh(g, look); m.onBeforeRender = renderer => renderer.getDrawingBufferSize(uView.value);
  m.name = 'airport lamps';
  return m;
}
/* One plane in the air at a time on each of the two long runways: it comes in on a slope of three degrees and rolls out, or runs and climbs away. */
const PERIOD = 100, GLIDE = Math.tan(3 * Math.PI / 180);
function flight(line, arriving, after, geo, materials, group) {
  const a = line[0], b = line[line.length - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  const plane = new THREE.Group();
  for (const [g, m] of [[geo.body, materials.white], [geo.paint, materials.blue]]) { const q = new THREE.Mesh(g, m); q.castShadow = true; plane.add(q); }
  plane.scale.setScalar(38); plane.rotation.order = 'YXZ'; plane.rotation.y = Math.atan2(u[0], u[1]); plane.name = 'airport flight'; group.add(plane);
  /** Where it is, `t` seconds into its turn: metres along the runway from its start, above it, and the pitch of the nose. */
  const path = arriving
    ? t => t < 50 ? [-3200 + t * 70, Math.max(0, (400 - (-3200 + t * 70)) * GLIDE), t > 45 ? -.08 : .02] : [300 + 70 * (t - 50) - 1.75 * Math.min(t - 50, 20) ** 2, 0, 0]
    : t => { const s = 100 + 2.2 * t * t / 2, up = Math.max(0, s - 1500); return [s, up * .14, up ? -.14 : 0]; };
  const end = arriving ? 70 : 62;
  return now => {
    const t = (now / 1000 + after) % PERIOD;
    plane.visible = t < end; if (!plane.visible) return;
    const [s, high, pitch] = path(t), x = a[0] + u[0] * s, z = a[1] + u[1] * s;
    plane.position.set(x, H(a[0] + u[0] * Math.max(0, Math.min(l, s)), a[1] + u[1] * Math.max(0, Math.min(l, s))) + high, z); plane.rotation.x = pitch;
  };
}
export function buildAirport(scene, solid) {
  const group = new THREE.Group(); group.name = 'airport'; scene.add(group);
  let data = null, middle = null, flights = [], beacons = null;
  function raise(d) {
    const geo = airliner(), materials = { white: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .45, metalness: .1 }), blue: new THREE.MeshStandardMaterial({ color: '#2f6fa8', vertexColors: true, roughness: .5 }) };
    const painted = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5 });
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), C = new THREE.Color();
    for (const [g, mat, coloured] of [[geo.body, materials.white, false], [geo.paint, painted, true]]) {
      const m = new THREE.InstancedMesh(g, mat, d.planes.length);
      d.planes.forEach(([x, z, yaw, length, color], i) => { m.setMatrixAt(i, M.compose(P.set(x, H(x, z) + .1, z), Q.setFromAxisAngle(UP, yaw), S.setScalar(length))); if (coloured) m.setColorAt(i, C.set(color)); });
      m.computeBoundingSphere(); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = 'airport planes'; group.add(m); m.updateMatrixWorld(true);
    }
    const t = new THREE.Mesh(merge(tower(d.tower)), painted); t.name = 'airport tower'; t.castShadow = true; t.matrixAutoUpdate = false; group.add(t); t.updateMatrixWorld(true);
    beacons = lamps(d.runways); group.add(beacons);
    walls(solid, d);
    // the two runways that run along the shore, longest first
    const long = d.runways.map(([line]) => line).sort((p, q) => Math.hypot(q[q.length - 1][0] - q[0][0], q[q.length - 1][1] - q[0][1]) - Math.hypot(p[p.length - 1][0] - p[0][0], p[p.length - 1][1] - p[0][1]));
    const east = line => line[0][0] < line[line.length - 1][0] ? line : [...line].reverse();
    flights = [flight(east(long[0]), true, 0, geo, materials, group), flight(east(long[1]), false, 45, geo, materials, group)];
    const tick = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3)), new THREE.MeshBasicMaterial());
    tick.frustumCulled = false; tick.onBeforeRender = () => { const now = performance.now(); for (const f of flights) f(now); }; group.add(tick);
    middle = d.tower;
  }
  if (FACTS.AIRPORT) fetch(FACTS.AIRPORT).then(r => r.ok ? r.json() : Promise.reject(Error('missing ' + FACTS.AIRPORT))).then(d => { data = d; }).catch(e => console.warn(e.message));
  return {
    group,
    step(x, z) {
      if (data) { raise(data); data = null; }
      if (middle) group.visible = Math.hypot(x - middle[0], z - middle[1]) < FAR;
      if (beacons) { beacons.visible = night.value > .02; beacons.material.opacity = night.value; }
    }
  };
}

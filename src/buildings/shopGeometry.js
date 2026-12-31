import { roomFadeGLSL } from './roomGeometry.js';

// Analytic geometry seen through the same window and entrance as the depth photos.
// Intersections are in metres along a ray whose inward component is 1.
const number = value => value.toFixed(3);
const vector = values => `vec${values.length}(${values.map(number)})`;

export function shopGeometryGLSL(layout) {
  if (!layout) return `
    float shopGeometryWeight(int tile, float dist) { return 0.; }
    vec4 shopGeometry(vec2 pos, vec2 slope, float wide) { return vec4(0.); }
  `;
  const { tile, width, size, doorway, shelves, counter, taps, stools, pendants, wall, patches } = layout;
  return `
uniform float uShopGeometry;
float shopGeometryWeight(int tile, float dist) {
  if (tile != ${tile} || uShopGeometry < .5) return 0.;
  return ${roomFadeGLSL};
}
const vec3 sgSize = ${vector(size)};
const vec4 sgPatches[${patches.length}] = vec4[${patches.length}](${patches.map(vector)});
struct ShopHit { float z; int material; vec3 normal; };

void shopSurface(inout ShopHit hit, float z, int material, vec3 normal) {
  if (z > .001 && z < hit.z) hit = ShopHit(z, material, normal);
}

void shopBox(inout ShopHit hit, vec3 origin, vec3 inv, vec3 low, vec3 high, int material) {
  vec3 a = (low - origin) * inv, b = (high - origin) * inv;
  vec3 enter = min(a, b), exit = max(a, b);
  float near = max(enter.x, max(enter.y, enter.z));
  float far = min(exit.x, min(exit.y, exit.z));
  if (far < near || far <= .001) return;
  vec3 face = near > .001 ? enter : exit;
  float z = near > .001 ? near : far;
  vec3 axis = z == face.x ? vec3(1.,0.,0.) : z == face.y ? vec3(0.,1.,0.) : vec3(0.,0.,1.);
  shopSurface(hit, z, material, axis * sign(inv) * (near > .001 ? -1. : 1.));
}

void shopOval(inout ShopHit hit, vec3 origin, vec3 ray, vec3 center, vec3 radii, int material) {
  vec3 p = (origin - center) / radii, d = ray / radii;
  float a = dot(d,d), b = dot(p,d), c = dot(p,p)-1.;
  float discriminant = b*b-a*c;
  if (discriminant < 0.) return;
  float z = (-b-sqrt(discriminant))/a;
  if (z <= .001) z = (-b+sqrt(discriminant))/a;
  shopSurface(hit, z, material, normalize((p+d*z)/radii));
}

vec3 shopSurfaceColor(int material, vec2 uv) {
  vec4 crop = sgPatches[material];
  vec2 at = mix(crop.xy, crop.zw, clamp(uv, 0., 1.));
  return textureLod(uDisplay, (vec2(mod(float(${tile}),4.),7.-floor(float(${tile})*.25))+at)/vec2(4.5,8.), 0.).rgb;
}

vec4 shopGeometry(vec2 pos, vec2 slope, float wide) {
  float scale = ${number(width)} / wide;
  vec3 origin = vec3(pos.x * scale, pos.y, 0.);
  vec3 ray = vec3(slope.x * scale, slope.y, 1.);
  vec3 inv = 1. / (max(abs(ray), vec3(.00001)) * mix(vec3(-1.), vec3(1.), step(0., ray)));
  ShopHit hit = ShopHit(16., 3, vec3(0.,0.,-1.));

  // 1. Shell. Each surface has a distinct texture projection and remains
  // continuous under the furniture, where the source picture has no samples.
  if (ray.y < 0.) shopSurface(hit, -origin.y * inv.y, 0, vec3(0.,1.,0.));
  if (ray.y > 0.) shopSurface(hit, (sgSize.y-origin.y)*inv.y, 1, vec3(0.,-1.,0.));
  if (abs(ray.x) > .00001) shopSurface(hit, (sign(ray.x)*sgSize.x-origin.x)*inv.x, 2, vec3(-sign(ray.x),0.,0.));

  // 2. A recessed rear opening with thick jambs and a separate back face.
  vec3 rear = origin + ray * sgSize.z;
  const float doorX = ${number(doorway.x)}, doorHalf = ${number(doorway.width / 2)};
  const float doorTop = ${number(doorway.height)}, doorDepth = ${number(doorway.recess)};
  if (abs(rear.x-doorX) >= doorHalf || rear.y >= doorTop) {
    shopSurface(hit, sgSize.z, 3, vec3(0.,0.,-1.));
  } else {
    float jamb = (doorX+sign(ray.x)*doorHalf-origin.x)*inv.x;
    if (jamb > sgSize.z) shopSurface(hit,jamb,3,vec3(-sign(ray.x),0.,0.));
    float lintel = (doorTop-origin.y)*inv.y;
    if (lintel > sgSize.z) shopSurface(hit,lintel,3,vec3(0.,-1.,0.));
    shopSurface(hit,sgSize.z+doorDepth,10,vec3(0.,0.,-1.));
  }

  // 3. Wall shelving, with a backing and horizontal boards that occlude it.
  const float sx = ${number(shelves.x)}, sy = ${number(shelves.y)}, sd = ${number(shelves.depth)};
  const float sf = ${number(shelves.start)}, sb = ${number(shelves.end)}, sr = ${number(shelves.rise)};
  shopBox(hit,origin,inv,vec3(sx,sy,sf),vec3(sx+.045,sy+sr*float(${shelves.rows}),sb),4);
  for (int i=0; i<=${shelves.rows}; i++) {
    float y = sy + float(i)*sr;
    shopBox(hit,origin,inv,vec3(sx,y,sf),vec3(sx+sd,y+.043,sb),5);
  }
  for (int i=0; i<5; i++) {
    float z = mix(sf,sb-.06,float(i)*.25);
    shopBox(hit,origin,inv,vec3(sx,sy,z),vec3(sx+sd,sy+sr*float(${shelves.rows}),z+.06),5);
  }

  // 4. Counter carcass and projecting top. Its hidden end and underside
  // use the wood finish rather than stretching the visible face around them.
  const vec3 counterLow = ${vector(counter.min)}, counterHigh = ${vector(counter.max)};
  const vec3 lip = vec3(${number(counter.overhang)},0.,${number(counter.overhang)});
  shopBox(hit,origin,inv,counterLow,counterHigh,5);
  shopBox(hit,origin,inv,vec3(counterLow.x,counterHigh.y,counterLow.z)-lip,
          vec3(counterHigh.x,${number(counter.top)},counterHigh.z)+lip,6);

  // 5. Beer taps, including the side of the column and the overhanging spout.
  for (int i=0; i<${taps.count}; i++) {
    vec3 at = ${vector([taps.x, taps.y, taps.z])} + vec3(0.,0.,float(i)*${number(taps.spacing)});
    shopBox(hit,origin,inv,at-vec3(.066,0.,.065),at+vec3(.066,.06,.065),8);
    shopOval(hit,origin,ray,at+vec3(0.,.162,0.),vec3(.033,.171,.035),8);
    shopOval(hit,origin,ray,at+vec3(.064,.285,0.),vec3(.085,.035,.038),8);
  }

  // 6. Separate seats and legs. The aisle and counter remain visible between them.
  for (int i=0; i<${stools.count}; i++) {
    vec3 at = ${vector([stools.x, 0, stools.start])} + vec3(0.,0.,float(i)*${number(stools.spacing)});
    shopOval(hit,origin,ray,at+vec3(0.,${number(stools.height)},0.),vec3(.184,.063,.177),7);
    for (int leg=0; leg<4; leg++) {
      vec3 foot = at + vec3(leg<2 ? -.109 : .109,0.,leg%2==0 ? -.109 : .109);
      shopBox(hit,origin,inv,foot-vec3(.017,0.,.017),foot+vec3(.017,${number(stools.height)},.017),5);
    }
    shopBox(hit,origin,inv,at+vec3(-.12,.235,-.12),at+vec3(.12,.256,-.097),8);
    shopBox(hit,origin,inv,at+vec3(.098,.235,-.12),at+vec3(.12,.256,.12),8);
  }

  // 7. Pendant globes and their cords, independent of the ceiling and rear wall.
  for (int i=0; i<${pendants.count}; i++) {
    vec3 at = ${vector([pendants.x, pendants.height, pendants.start])} + vec3(0.,float(i)*.07,float(i)*${number(pendants.spacing)});
    shopOval(hit,origin,ray,at,vec3(.173,.156,.173),9);
    shopBox(hit,origin,inv,at+vec3(-.009,.12,-.009),vec3(at.x+.009,sgSize.y,at.z+.009),5);
  }

  // The wall facing the counter is mostly outside the photo. Model its
  // frames and brass sconces so the oblique view has its own details.
  const float wallX = ${number(wall.x)}, frameY = ${number(wall.height)};
  for (int i=0; i<${wall.frames}; i++) {
    float z = ${number(wall.start)} + float(i)*${number(wall.spacing)};
    shopBox(hit,origin,inv,vec3(wallX-.047,frameY-.32,z-.30),
            vec3(wallX,frameY+.28,z+.30),11);
    shopBox(hit,origin,inv,vec3(wallX-.049,frameY-.28,z-.26),
            vec3(wallX-.046,frameY+.24,z+.26),12);
    shopBox(hit,origin,inv,vec3(wallX-.16,2.13,z+.44),
            vec3(wallX,2.18,z+.50),8);
    shopOval(hit,origin,ray,vec3(wallX-.16,2.22,z+.47),vec3(.058,.102,.069),9);
  }
  shopBox(hit,origin,inv,vec3(wallX-.034,.90,.13),
          vec3(wallX,.962,sgSize.z),5);

  vec3 p = origin + ray * hit.z;
  vec2 uv = vec2(p.x,p.y);
  int m = hit.material;
  if (m == 0) uv = fract(p.xz / vec2(.43,.64));
  if (m == 1) uv = fract(p.xz / vec2(.72,1.08));
  if (m == 2) uv = vec2(fract(p.z*.83),p.y/sgSize.y);
  if (m == 10) uv = vec2((p.x-doorX)/(2.*doorHalf)+.5,p.y/doorTop);
  if (m == 4) uv = fract(vec2(p.z*.87,(p.y-sy)/sr));
  if (m == 5) uv = vec2(fract((abs(hit.normal.x)>.5?p.z:p.x)*2.1),fract(p.y));
  if (m == 6) uv = fract(vec2(p.z*.64,abs(hit.normal.y)>.5?p.x*.7:p.y*8.));
  if (m == 7) uv = clamp(vec2(hit.normal.x,hit.normal.z)*.5+.5,0.,1.);

  vec3 color;
  if (m == 8) color = mix(vec3(.08,.029,.007),vec3(.67,.36,.065),pow(max(0.,dot(hit.normal,normalize(vec3(.62,.52,-.52)))),3.));
  else if (m == 9) color = mix(vec3(.94,.53,.19),vec3(1.75,1.29,.67),hit.normal.y*.5+.5);
  else if (m == 2) {
    vec3 plaster = vec3(.16,.103,.057);
    float grain = shopSurfaceColor(2,uv).r;
    float lampZ = mod(p.z-${number(wall.start)}-.47+${number(wall.spacing*.5)},${number(wall.spacing)})-${number(wall.spacing*.5)};
    float lampY = p.y-2.22;
    float glow = exp(-7.*lampZ*lampZ-4.*lampY*lampY);
    color = p.y < .92 ? shopSurfaceColor(5,vec2(fract(p.z*1.52),p.y/.92))
                      : plaster*(.84+.24*grain)+vec3(.32,.18,.065)*glow;
  }
  else if (m == 3) color = mix(vec3(.066,.033,.014),vec3(.105,.066,.037),smoothstep(.2,2.,p.y));
  else if (m == 10) color = shopSurfaceColor(3,uv);
  else if (m == 11) color = vec3(.062,.025,.009);
  else if (m == 12) {
    float cardZ = mod(p.z-${number(wall.start)}+${number(wall.spacing*.5)},${number(wall.spacing)})-${number(wall.spacing*.5)};
    vec2 printUV = vec2(cardZ/.52+.5,(p.y-frameY+.28)/.52);
    float mat = smoothstep(.40,.44,max(abs(printUV.x-.5),abs(printUV.y-.5)));
    vec3 ink = shopSurfaceColor(4,printUV);
    color = mix(ink*vec3(.65,.97,.79),vec3(.37,.26,.14),mat);
  }
  else color = shopSurfaceColor(m,uv);

  float lamplight = .62 + .35*max(0.,dot(hit.normal,normalize(vec3(.75,.70,-.34))));
  if (m == 0) {
    lamplight *= mix(.5,1.,smoothstep(-.4,.34,p.x));
    // Soft contact under the nearest stool, including the two ends of the row.
    float seat = clamp(floor((p.z-${number(stools.start)})/${number(stools.spacing)}+.5),0.,${number(stools.count-1)});
    vec2 offset = p.xz-vec2(${number(stools.x)},${number(stools.start)}+seat*${number(stools.spacing)});
    lamplight *= mix(.57,1.,smoothstep(.005,.12,dot(offset,offset)));
  }
  if (m == 6 && hit.normal.y > .5) {
    float sheen = 1.-smoothstep(.0,.55,abs(reflect(normalize(ray),hit.normal).x));
    color += vec3(.068,.042,.022)*sheen;
  }
  if (m == 10) lamplight *= .88;
  if (m == 6 && hit.normal.y < -.5) lamplight *= .37;
  return vec4(color*(m==9 ? 1. : lamplight),hit.z);
}
`;
}

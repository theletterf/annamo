// Partition near objects into groups before packing. One ray can reject
// a whole shelf section without fetching each book or bottle.
function bounds(objects) {
  return [0, 1, 2].reduce(([low, high], axis) => [
    [...low, Math.min(...objects.map(object => object[0][axis]))],
    [...high, Math.max(...objects.map(object => object[1][axis]))],
  ], [[], []]);
}
function groups(objects) {
  if (!objects.length) return [];
  const [low, high] = bounds(objects);
  if (objects.length <= 8) return [{ low, high, objects }];
  const extent = low.map((value, axis) => high[axis] - value);
  const axis = extent.indexOf(Math.max(...extent));
  const order = [...objects].sort(([a,b], [c,d]) => a[axis] + b[axis] - c[axis] - d[axis]);
  const middle = Math.ceil(order.length / 2);
  return [...groups(order.slice(0, middle)), ...groups(order.slice(middle))];
}

// One row per room, in atlas order. Seven texels describe the room, two
// describe each group, and three describe each object in that group.
export function roomGeometryData(layouts) {
  const rooms = [...layouts.shops, ...layouts.upper].map(room => ({...room, groups:groups(room.objects)}));
  const width = 7 + Math.max(...rooms.map(room => 3 * room.objects.length + 2 * room.groups.length));
  const data = new Float32Array(width * rooms.length * 4);
  const channel = value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
  const finish = ([rgb, style = 0]) =>
    [16, 8, 0].map(shift => channel(((rgb >> shift) & 255) / 255)).concat(style);
  for (const [index, room] of rooms.entries()) {
    let at = index * width * 4;
    for (const texel of [
      [...room.size, 0], finish(room.wall), finish(room.floor), [room.groups.length, 0, 0, 0],
      ...room.lights.slice(0,3).concat([[0,0,0,0],[0,0,0,0],[0,0,0,0]]).slice(0,3),
      ...room.groups.flatMap(group => [
        [...group.low, group.objects.length], [...group.high, 0],
        ...group.objects.flatMap(([low, high, paint, oval]) => [[...low, Number(!!oval)], [...high, 0], finish(paint)]),
      ]),
    ]) {
      data.set(texel, at);
      at += 4;
    }
  }
  return { data, width, height: rooms.length };
}

// Distance from the camera to the glass in metres, shared by every furnished room.
const fullDetail = 80, photoOnly = fullDetail + 8;
export const roomFadeGLSL = `1. - smoothstep(${fullDetail}., ${photoOnly}., dist)`;

// The outer fade to plain glass must not dim the geometry while it is in range.
// Keep the original fade for photo mode and shaders without furnished rooms.
export const paneDetailGLSL = ray => `
  #ifdef ANNAMO_ROOM_GEOMETRY
    float detail=1.-smoothstep(mix(55.,${photoOnly}.,uRoomGeometry),120.,length(${ray}));
  #else
    float detail=1.-smoothstep(55.,120.,length(${ray}));
  #endif
`;

export const roomGeometryGLSL = `
#ifndef ANNAMO_ROOM_GEOMETRY
#define ANNAMO_ROOM_GEOMETRY
uniform highp sampler2D uRoomBounds;
uniform float uRoomGeometry;
float builtRoomWeight(float dist) {
  return uRoomGeometry * (${roomFadeGLSL});
}
vec4 roomPart(int column, int row) {
  return texelFetch(uRoomBounds, ivec2(column,row), 0);
}
vec4 builtRoom(int row, vec2 pos, vec2 slope, float wide, sampler2D pictured, vec2 cell, vec2 atlas) {
  vec3 size = roomPart(0,row).xyz;
  // Scale x to the opening while retaining the depth and ceiling height.
  float scale = 2. * size.x / wide;
  vec3 origin = vec3(clamp(pos.x * scale,-size.x+.001,size.x-.001), clamp(pos.y,.001,size.y-.001), 0.);
  vec3 ray = vec3(slope.x * scale, slope.y, 1.);
  vec3 inv = 1. / (max(abs(ray),vec3(.00001)) * mix(vec3(-1.),vec3(1.),step(0.,ray)));
  vec3 end = (vec3(sign(ray.x)*size.x, ray.y>0.?size.y:0., size.z)-origin)*inv;
  if (abs(ray.x)<.00001) end.x = size.z;
  if (abs(ray.y)<.00001) end.y = size.z;
  float depth = min(end.x,min(end.y,end.z));
  vec3 normal = vec3(0.,0.,-1.);
  vec4 paint = roomPart(1,row);
  if (depth < size.z) {
    if (depth == end.x) normal = vec3(-sign(ray.x),0.,0.);
    else {
      normal = vec3(0.,-sign(ray.y),0.);
      paint = ray.y<0. ? roomPart(2,row) : vec4(mix(paint.rgb,vec3(.7),.68),0.);
    }
  }

  vec3 hitLow=vec3(-size.x,0.,0.), hitHigh=size;
  int groups = int(roomPart(3,row).x), first = 7;
  for (int group=0; group<groups; group++) {
    vec4 groupLow = roomPart(first,row);
    vec3 groupHigh = roomPart(first+1,row).xyz;
    int count = int(groupLow.w), start = first+2;
    first = start+3*count;
    vec3 enter = (groupLow.xyz-origin)*inv, leave = (groupHigh-origin)*inv;
    vec3 groupNear = min(enter,leave), groupFar = max(enter,leave);
    float begin = max(groupNear.x,max(groupNear.y,groupNear.z));
    float end = min(groupFar.x,min(groupFar.y,groupFar.z));
    if (begin >= depth || end < max(begin,.001)) continue;
    for (int i=0; i<count; i++) {
      int column = start+3*i;
      vec4 lo = roomPart(column,row);
      vec3 hi = roomPart(column+1,row).xyz;
      vec3 a = (lo.xyz-origin)*inv, b = (hi-origin)*inv;
      vec3 near = min(a,b), far = max(a,b);
      float hit = max(near.x,max(near.y,near.z));
      float leave = min(far.x,min(far.y,far.z));
      if (leave < max(hit,.001) || hit >= depth) continue;
      vec3 face;
      if (lo.w>.5) {
        vec3 radius = (hi-lo.xyz)*.5;
        vec3 p = (origin-(hi+lo.xyz)*.5)/radius, d = ray/radius;
        float aa = dot(d,d), bb = dot(p,d);
        float discriminant = bb*bb-aa*(dot(p,p)-1.);
        if (discriminant<0.) continue;
        float root = sqrt(discriminant);
        hit = (-bb-root)/aa;
        if (hit<=.001) hit = (-bb+root)/aa;
        face = normalize((p+d*hit)/radius);
      } else {
        bool inside = hit<=.001;
        if (inside) hit = leave;
        vec3 slabs = inside ? far : near;
        face = (hit==slabs.x?vec3(1.,0.,0.):hit==slabs.y?vec3(0.,1.,0.):vec3(0.,0.,1.))
               * sign(inv) * (inside?1.:-1.);
      }
      if (hit>.001 && hit<depth) {
        depth = hit;
        normal = face;
        paint = roomPart(column+2,row);
        hitLow = lo.xyz;
        hitHigh = hi;
      }
    }
  }

  vec3 p = origin+ray*depth;
  vec2 uv = abs(normal.y)>.5 ? p.xz : abs(normal.x)>.5 ? p.zy : p.xy;
  vec3 color = paint.rgb;
  float grain = fract(sin(dot(floor(uv*750.),vec2(12.9898,78.233)))*43758.5453);
  if (paint.a==1.) {
    float joints = smoothstep(.47,.495,abs(fract(uv.x*6.)-.5));
    color *= .87+.15*sin(uv.x*145.+sin(uv.y*8.)*.9)-.23*joints;
  }
  if (paint.a==2.) {
    vec2 grid = abs(fract(uv*4.)-.5);
    float grout = smoothstep(.46,.49,max(grid.x,grid.y));
    color *= (1.-.33*grout)*(.85+.15*step(.5,fract(dot(floor(uv*4.),vec2(.5)))));
  }
  if (paint.a==3.) return vec4(color*(.8+.28*normal.y),depth);
  if (paint.a==4.) {
    // Polished metal catches the bright opening as the viewer passes it.
    vec3 reflected = reflect(normalize(ray),normal);
    float windowLight = smoothstep(.3,.95,-reflected.z);
    float band = 1.-smoothstep(.0,.32,abs(reflected.y-.24));
    color += (color*.32+vec3(.08,.09,.10))*windowLight*(.32+band);
  }
  if (paint.a==5.) {
    vec2 brick = vec2(uv.x*3.+floor(uv.y*9.)*.5,uv.y*9.);
    vec2 edge = abs(fract(brick)-.5);
    color = mix(color,color*.49,smoothstep(.45,.49,max(edge.x,edge.y)));
  }
  // The atlas remains a material source. Unlike the depth photo, its crops
  // are projected onto the face of the solid the ray actually reached.
  if (paint.a>=6.) {
    vec3 local=clamp((p-hitLow)/max(vec3(.001),hitHigh-hitLow),.003,.997);
    vec2 faceUV=abs(normal.x)>.5 ? local.zy : abs(normal.y)>.5 ? local.xz : local.xy;
    vec2 low=vec2(.13,.49), span=vec2(.18,.24);
    if (paint.a==7.) { low=vec2(.46,.29); span=vec2(.09,.39); }
    if (paint.a==8.) {
      low=vec2(.12+.37*step(.5,fract(hitLow.z*2.7)),.38+.25*fract(hitLow.y*2.3));
      span=vec2(.14,.11);
    }
    vec3 decal=textureLod(pictured,(cell+low+span*faceUV)/atlas,0.).rgb;
    float strength=paint.a==8.?.40:paint.a==7.?.66:.74;
    color=mix(color,decal,strength);
  }
  float floorHit=step(.5,normal.y)*(1.-step(.02,p.y));
  if (floorHit>.5) {
    vec2 at=vec2(.40,.042)+vec2(.18,.108)*fract(uv*vec2(1.02,.71));
    vec3 floorSample=textureLod(pictured,(cell+at)/atlas,1.).rgb;
    color=mix(color,floorSample,.51);
  }

  float key=.52+.28*max(0.,dot(normal,normalize(vec3(.46,.62,-.63))));
  vec3 lighting=vec3(key*mix(.58,1.,1.-depth/size.z));
  for (int i=0;i<3;i++) {
    vec4 source=roomPart(4+i,row);
    vec3 delta=source.xyz-p;
    float facing=max(0.,dot(normal,normalize(delta+vec3(.00001))));
    vec3 tint=mix(vec3(1.,.76,.52),vec3(.83,.92,1.),step(1.5,source.w));
    lighting += tint*facing*mod(source.w,2.)*.79/(1.+.62*dot(delta,delta));
    if (source.w>1.5) lighting+=tint*facing*.61/(1.+.62*dot(delta,delta));
  }
  // Cool daylight reaches the front edges. Warm bounce lifts undersides.
  float daylight = max(0.,-normal.z*.73+normal.y*.45)*(1.-smoothstep(0.,size.z,p.z));
  lighting += vec3(.12,.15,.18)*daylight + vec3(.065,.04,.021)*max(0.,-normal.y);
  float corner=min(size.x-abs(p.x),size.z-p.z);
  float occlusion=1.;
  if (floorHit>.5) occlusion=mix(.49,1.,smoothstep(.0,.48,corner));
  else if (abs(normal.y)<.5) occlusion=mix(.57,1.,smoothstep(.0,.45,min(p.y,size.y-p.y)));
  // Use the winning bounds for contact shading, without another ray walk.
  if (hitLow.z>0.) {
    float gap = min(p.y,min(corner,size.y-p.y));
    occlusion *= mix(.64,1.,smoothstep(0.,.16,gap));
    occlusion *= mix(.76,1.,smoothstep(-1.,0.,normal.y));
  }
  return vec4(color*lighting*occlusion*(.98+.04*grain),depth);
}
#endif
`;

import { daylight } from '../render/sun.js';
import { THREE, SPARE, clamp, IMG } from '../shared/util.js';
import { Probe } from '../render/post.js';
import { night } from '../render/night.js';
import { wet } from './weather.js';
import { brine } from '../buildings/far.js';
import { buildWaves, dressSea, lightWater, toneWater } from '../nature/water.js';
import { LATITUDE } from '#city/facts';
import { haze, moonDirection } from './skyMath.js';
const LAT = LATITUDE * Math.PI / 180, DEC = 14 * Math.PI / 180;

export function buildSky(scene, renderer, hi) {
  const U = {
    sun: { value: new THREE.Vector3(0, 1, 0) },
    moon: { value: new THREE.Vector3(...moonDirection(23)) },
    day: { value: 1 }, gold: { value: 0 }, t: { value: 0 },
    haze: { value: new THREE.Color() }, tDay: { value: null }, tEve: { value: null },
    eve: { value: 0 }, wrap: { value: new THREE.Vector4() }, lod: { value: 0 },
    disc: { value: 1 }, cloud: { value: 0 }, dust: { value: 0 }, flash: wet.uFlash, storm: wet.uStorm, bolt: wet.uBolt,
  };
  for (const [k, n] of [['tDay', 'sky_day'], ['tEve', 'sky_eve']]) { const t = U[k].value = new THREE.Texture(IMG[n]); t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; }
  // High in the day only one of the two skies shows, and at night neither. A phone then takes the other off its graphics card.
  const skies = { tDay: U.tDay.value, tEve: U.tEve.value }, none = SPARE && !renderer.isWebGPURenderer ? new THREE.DataTexture(new Uint8Array(4), 1, 1) : null; if (none) none.needsUpdate = true;
  const hold = (k, on) => { const v = on ? skies[k] : none; if (U[k].value === v) return; U[k].value = v; if (!on) skies[k].dispose(); };
  const sm = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: U, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z=gl_Position.w; }', fragmentShader: `varying vec3 d; uniform vec3 sun,moon,haze,bolt; uniform float day,gold,t,eve,lod,disc,cloud,flash,storm,dust; uniform vec4 wrap; uniform sampler2D tDay,tEve;
    float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z);}
    float sn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
    // two photographed skies, turned and stretched so that their sun stands where ours does
    vec3 sky(sampler2D m,float u,float e,float g){ vec3 v=textureLod(m,vec2(u,pow(e,g)),lod).rgb; v=pow(v,vec3(2.2)); return v/max(1.-v,.02); }
    void main(){ vec3 v=normalize(d); float y=max(v.y,0.),m=max(dot(v,sun),0.),e=clamp(asin(clamp(y,0.,1.))*.63662,.002,.998),u=.5+(atan(v.x,-v.z)-wrap.x)*.1591549+t*.00002; vec3 c=vec3(0.);
      if(eve<1.) c+=sky(tDay,u,e,wrap.y)*(1.-eve)*wrap.w; if(eve>0.) c+=sky(tEve,u,e,wrap.z)*eve*wrap.w*mix(vec3(1.04,1.,.95),vec3(1.5,.92,.6),gold*(.25+.75*pow(m*.5+.5,2.))*(1.-.6*y)); c=mix(vec3(.004,.007,.017)+haze*.55*exp(-y*5.),c,day);
      c=mix(c,haze,(1.-smoothstep(-.01,.075,v.y))*.8); c+=vec3(1.,.5,.2)*gold*pow(m,6.)*(1.-y)*.9*disc; c+=vec3(1.,.93,.8)*smoothstep(.99985,.99994,dot(v,sun))*50.*day*disc;
      float high=smoothstep(.35,.8,sun.y); c+=mix(vec3(1.,.72,.42),vec3(1.,.94,.84),high)*(pow(m,900.)*(1.1+3.*high)+pow(m,90.)*(.16+.3*high))*day*disc*(1.-cloud)*(1.-dust);
      // Warm marine haze low on the horizon, strongest towards the sunset.
      float belt=gold*(1.-cloud)*exp(-9.*abs(v.y-.045));
      c+=belt*mix(vec3(.12,.038,.045),vec3(.65,.21,.062),pow(m,4.));
      float nc=0., md=dot(v,moon);
      if(day<.88){
        float nVis=(1.-smoothstep(.08,.88,day))*(1.-cloud*.35);
        vec2 nq=v.xz/(y+.26)*1.15+vec2(t*.0055,t*.0022);
        float nf=sn(nq)*.55+sn(nq*2.4+3.7)*.3+sn(nq*5.2+9.1)*.15;
        // Sodium and LED glow inland fades toward the darker Mediterranean.
        float inland=.5+.5*dot(v.xz,vec2(-.7071,-.7071));
        vec3 glow=mix(vec3(.009,.017,.032),vec3(.113,.054,.03),inland);
        float veil=sn(nq*.52-vec2(t*.001,1.3));
        c+=glow*exp(-y*3.1)*nVis*(.65+.65*veil);
        nc=smoothstep(.34,.77,nf*.8+veil*.2)*smoothstep(.015,.22,y)*nVis*.81;
        float moonVis=(1.-smoothstep(.02,.65,day))*smoothstep(-.02,.08,v.y)*(1.-cloud*.82);
        if(moonVis>.001){
          c+=vec3(.42,.56,.84)*(pow(max(md,0.),18.)*.22+pow(max(md,0.),200.)*.4)*moonVis*(1.-nc*.45);
          if(md>.998 && disc>.5){
            vec3 mu=normalize(cross(abs(moon.y)>.95?vec3(1.,0.,0.):vec3(0.,1.,0.),moon)), mv=cross(moon,mu);
            vec2 mp=vec2(dot(v,mu),dot(v,mv))/.031;
            float maria=.62+.38*sn(mp*2.6+4.1)-.28*sn(mp*5.8+1.3), limb=smoothstep(1.05,.2,length(mp));
            c+=vec3(.9,.93,1.)*smoothstep(.99946,.99962,md)*maria*(.68+.32*limb)*2.1*moonVis*(1.-nc*.78);
          }
        }
      }
      if(nc>.001){
        vec3 ncCol=vec3(.02,.03,.055)+vec3(.34,.45,.7)*pow(max(md,0.),5.)*.38+vec3(.175,.09,.052)*exp(-y*2.7);
        c=mix(c,ncCol,nc);
      }
      if(cloud>0.){ vec2 q=v.xz/(y+.22)*1.3+t*.012; float s=(sn(q)*.55+sn(q*2.3+4.)*.3+sn(q*5.1)*.15); vec3 ov=haze*mix(1.,.66+.72*s,smoothstep(.02,.3,y)*.8)*(1.+.25*y); 
        // a storm's clouds hang lower and darker, torn into heavy bellies
        if(storm>0.){ float f=sn(q*.55-t*.008)*.6+sn(q*1.5+2.3)*.28+s*.24; ov*=mix(1.,.42+.72*smoothstep(.2,.85,f),storm*smoothstep(.0,.3,y)); }
        if(flash>0.){ float at=mix(1.,.3+1.9*pow(max(dot(v,bolt),0.),6.),storm); ov+=vec3(.58,.68,.95)*flash*(.18+.82*s)*smoothstep(.02,.38,y)*at; } c=mix(c,ov,cloud); }
      // Saharan dust: an even ochre veil, brightest low down and round a pale sun
      if(dust>0.){ vec3 o=haze*(1.14-.5*smoothstep(0.,.8,y))*(1.+.55*pow(m,7.)*day); o*=.93+.14*sn(v.xz/(y+.3)*1.6+t*.01); c=mix(c,o,dust*(1.-.07*y)); }
      gl_FragColor=vec4(c,1.); #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`.replace('c,1.); #', 'c,1.);\n#') });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(4000, 32, 20), sm); dome.renderOrder = 1000; /* last, at the very back: only where nothing stands before it */ dome.frustumCulled = false; scene.add(dome);
  if (brine) dressSea(brine, U, hi); lightWater(U, hi); const waves = buildWaves(scene, U, hi);
  const probe = renderer.isWebGPURenderer ? renderer.rearView(renderer,scene,hi) : new Probe(renderer, scene, hi); probe.dome = dome;
  const { sun, follow } = daylight(scene, hi && !renderer.isWebGPURenderer);
  const fill = new THREE.HemisphereLight('#cfe0ff', '#8a7a64', .4); scene.add(fill); scene.fog = new THREE.FogExp2('#b9c8d6', .00062);
  const dir = new THREE.Vector3(), day = new THREE.Color(.61, .71, .86), eve = new THREE.Color(.74, .45, .28), ngt = new THREE.Color('#141a28'), air = new THREE.Color(), DUSK = new THREE.Color('#ff9a4d'), MOON_AIR = new THREE.Color('#6f8cc4'), E9 = Math.log(1.01 / 90), GREY = new THREE.Color(), SKY = new THREE.Color(), LEAD = new THREE.Color(.47, .51, .56), SLATE = new THREE.Color(.07, .086, .1), SOOT = new THREE.Color(.02, .021, .027), CITY = new THREE.Color(.034, .031, .034), OCHRE = new THREE.Color(), SAND = new THREE.Color(.6, .34, .14), EMBER = new THREE.Color(.55, .17, .045), LAMPLIT = new THREE.Color(.07, .034, .016), AMBER = new THREE.Color(1, .5, .18), SIFTED = new THREE.Color(1, .66, .36);
  let fillBase = .4;
  return { sun, U, waves, dir: U.sun.value, air, probe, cloud: 0, dust: 0, set(h, cloud = 0, storm = 0, dust = 0) {
    const H = (h - 13.9) * Math.PI / 12, sa = Math.sin(LAT) * Math.sin(DEC) + Math.cos(LAT) * Math.cos(DEC) * Math.cos(H), e = -Math.cos(DEC) * Math.sin(H), n = Math.cos(LAT) * Math.sin(DEC) - Math.sin(LAT) * Math.cos(DEC) * Math.cos(H); dir.set(e, sa, -n).normalize(); U.sun.value.copy(dir);
    U.moon.value.set(...moonDirection(h));
    const d = clamp((sa + .05) / .3), g = clamp(1 - Math.abs(sa - .06) / .22); U.day.value = d; U.gold.value = g; U.haze.value.copy(ngt).lerp(day, d).lerp(eve, g * .55); this.cloud = U.cloud.value = cloud; if (cloud) { GREY.copy(CITY).lerp(LEAD, d); if (storm) { SKY.copy(SOOT).lerp(SLATE, d); GREY.lerp(SKY, .85 * storm); } const w = clamp(g * .3 * d) * (1 - .6 * storm); GREY.lerp(eve, w); U.haze.value.lerp(GREY, cloud); } this.dust = U.dust.value = dust; if (dust) { OCHRE.copy(LAMPLIT).lerp(SAND, d).lerp(EMBER, g * d * .7); U.haze.value.lerp(OCHRE, .94 * dust); } scene.fog.color.copy(U.haze.value); night.value = clamp((.1 - sa) / .16);
    { const el = Math.max(.6, Math.asin(clamp(sa, -1, 1)) * 57.296) / 90, k = Math.log(el); U.wrap.value.set(Math.atan2(e, n), clamp(Math.log(59.46 / 90) / k, .3, 1.5), clamp(E9 / k, .75, 2.2), .25 + d * .75); U.eve.value = 1 - THREE.MathUtils.smoothstep(sa, .1, .42); if (none) { hold('tDay', d > 0 && U.eve.value < 1); hold('tEve', d > 0 && U.eve.value > 0); } }
    const up = sa > -.03;
    if (!up) dir.copy(U.moon.value).setY(Math.max(.42, U.moon.value.y)).normalize();
    sun.color.set('#fff1dc').lerp(DUSK, up ? g * .75 : 0);
    if (!up) sun.color.set('#9ab6e8');
    sun.intensity = up ? 6.55 * clamp((sa + .03) / .2) : .62;
    if (up) air.copy(sun.color).multiplyScalar(.55 * clamp((sa + .03) / .2));
    else air.copy(MOON_AIR).multiplyScalar(.11 * clamp(U.moon.value.y * 2.5));
    fill.intensity = .05 + night.value * .5; fill.color.copy(U.haze.value).lerp(new THREE.Color('#fff'), .5 * d).lerp(new THREE.Color('#8b83a0'), night.value * .8); scene.environmentIntensity = .81 + night.value * .09;
    const v = night.value; if (cloud) { sun.intensity *= 1 - (up ? .94 : .6) * cloud; air.multiplyScalar(1 - .92 * cloud); fill.intensity += .22 * d * cloud; night.value = Math.max(v, .34 * cloud + .4 * storm); fill.intensity *= 1 - .45 * storm * d; sun.intensity *= 1 - .6 * storm; scene.environmentIntensity *= 1 - .2 * storm * d; } // shops switch their lights on
    if (dust) { sun.color.lerp(AMBER, (up ? .85 : .5) * dust); sun.intensity *= 1 - (up ? .55 : .4) * dust; air.lerp(OCHRE.copy(air).multiply(SIFTED), dust); fill.color.lerp(AMBER, .25 * d * dust); fill.intensity += .2 * d * dust; }
    fillBase = fill.intensity; toneWater(U.haze.value, air, d, cloud, night.value);
    return v;
  }, /** The debug panel's factor on the haze. */ thickness: 1, follow(p, cam, ahead = [0, 0], up = 0, edge = Infinity, open = 1) { dome.position.copy(cam); fill.intensity = fillBase + (renderer.isWebGPURenderer ? .2+U.day.value*1.65 : 0) + wet.uFlash.value * (.28 + 1.9 * wet.uStorm.value); scene.fog.density = Math.min(.00096 - .00065 * clamp((cam.y - p.y - 30) / 250), haze(up, edge)) * open * (1 + 1.9 * this.cloud + .24*U.gold.value*(1-this.cloud) + 1.3 * this.dust) * this.thickness; follow(p, dir, ahead); } };
}

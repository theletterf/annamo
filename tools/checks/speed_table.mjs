// The tables of speed_check.mjs and fps_check.mjs. In the first, each run is an object with a number for every line below.
const n=(v,d)=>v.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
/** `enough`: from which share on a difference counts. Times waver from run to run, counts hardly. */
export const LINES=[
  {key:'frame',name:'Script per frame, typical',show:v=>n(v,1)+' ms',enough:.15},
  {key:'slow',name:'Script per frame, slowest 5%',show:v=>n(v,1)+' ms',enough:.2},
  {key:'streets',name:'Building streets on the way',show:v=>n(v,1)+' s',enough:.25},
  {key:'ready',name:'Start, without the drawing',show:v=>n(v,1)+' s',enough:.15},
  {key:'draws',name:'Draw calls per frame',show:v=>n(v,0),enough:.02},
  {key:'triangles',name:'Triangles per frame',show:v=>n(v,0)+'k',enough:.02},
  {key:'peak',name:'Triangles, heaviest 5% of frames',show:v=>n(v,0)+'k',enough:.02},
  {key:'shaders',name:'Shaders at the start',show:v=>n(v,0),enough:.02},
  {key:'late',name:'Shaders built while riding',show:v=>n(v,0),enough:.02},
  {key:'loaded',name:'Download',show:v=>n(v,1)+' MB',enough:.02}];

const median=l=>{ const s=[...l].sort((a,b)=>a-b), m=s.length>>1; return s.length%2 ? s[m] : (s[m-1]+s[m])/2; };

/** -1: clearly less than before, 1: clearly more, 0: no telling. Clear means far enough apart, and no run of one side among those of the other. */
export function compare(now,before,enough) {
  const a=median(now), b=median(before);
  if(Math.abs(a-b)<=enough*Math.abs(b)) return 0;
  return Math.min(...now)>Math.max(...before) ? 1 : Math.max(...now)<Math.min(...before) ? -1 : 0;
}

export function table(city,now,before) {
  const of=(runs,k)=>runs.map(r=>r[k]);
  if(!before) return [`### ${city}`,'','| | This build |','|---|---:|',...LINES.map(l=>`| ${l.name} | ${l.show(median(of(now,l.key)))} |`)].join('\n');
  const rows=LINES.map(l=>{
    const a=of(now,l.key), b=of(before,l.key), way=compare(a,b,l.enough), from=median(b), to=median(a);
    const change=way ? `${way>0 ? '🔺 +' : '🟢 −'}${from ? n(Math.abs(to/from-1)*100,0)+'%' : l.show(Math.abs(to-from))}` : 'same';
    return {way,text:`| ${l.name} | ${l.show(from)} | ${l.show(to)} | ${change} |`};
  });
  const more=rows.filter(r=>r.way>0).length, less=rows.filter(r=>r.way<0).length;
  const sum=more || less ? [more && `${more} heavier`,less && `${less} lighter`].filter(Boolean).join(', ') : 'no clear difference';
  return [`### ${city}: ${sum}`,'','| | Before | After | Change |','|---|---:|---:|---:|',...rows.map(r=>r.text)].join('\n');
}

/** From which share on a difference in frame times counts. */
export const CLEAR=.06;
const PARTS=30;
/** One time for a build, in ms. rounds: each a list of frame times along the same way. What holds a machine up hits other frames in
    every round, so each frame counts with its median, and the average of those stands for the ride. */
export const typical=rounds=>rounds[0].reduce((sum,_,i)=>sum+median(rounds.map(r=>r[i])),0)/rounds[0].length;

/** How many times as long the ride takes now as before. Each frame is compared with the same frame of the other build, drawn a moment
    earlier or later, so that a slow spell of the machine hits both. Light and heavy frames, such as those that renew a reflection, are
    judged apart, as what makes only a few frames heavier would otherwise not count: the median change of each thirtieth, by its weight. */
export function ratio(now,before) {
  const least=i=>Math.min(...now.map(r=>r[i]),...before.map(r=>r[i])), frames=before[0].map((_,i)=>[least(i),i]).sort((a,b)=>a[0]-b[0]);
  let was=0, is=0;
  for(let p=0;p<PARTS;p++) {
    const part=frames.slice(Math.round(p*frames.length/PARTS),Math.round((p+1)*frames.length/PARTS));
    const pairs=part.flatMap(([,i])=>now.map((r,k)=>[before[k][i],r[i]])).filter(([b,a])=>a>0 && b>0);
    if(!pairs.length) continue;
    const weight=median(pairs.map(([b])=>b))*part.length;
    was+=weight; is+=weight*median(pairs.map(([b,a])=>a/b));
  }
  return is/was;
}

/** One time for each build, in ms: [now, before], or [now] alone. */
const both=(now,before)=>{ if(!before) return [typical(now)]; const was=typical(before); return [was*ratio(now,before),was]; };

/** more: how much more there is than before; good: whether more is better. */
const shift=(more,good)=>Math.abs(more)<=CLEAR ? 'same' : `${more>0===good ? '🟢' : '🔺'} ${more>0 ? '+' : '−'}${n(Math.abs(more)*100,0)}%`;

/** now, before: {frame, card}, lists of rounds as above. `card` is missing where the browser cannot time the graphics card. */
export function fpsTable(city,now,before) {
  const fps=t=>n(1000/t,1), ms=t=>n(t,1)+' ms', card=now.card && (!before || before.card);
  const [frame,frameWas]=both(now.frame,before?.frame), [time,timeWas]=card ? both(now.card,before?.card) : [];
  const a={frame,card:time}, b=before && {frame:frameWas,card:timeWas};
  if(!b) return [`### ${city}`,'','| | This build |','|---|---:|',`| Frames per second | ${fps(a.frame)} |`,...(card ? [`| Graphics card per frame | ${ms(a.card)} |`] : [])].join('\n');
  const faster=b.frame/a.frame-1, sum=Math.abs(faster)<=CLEAR ? 'no clear difference' : faster>0 ? 'faster' : 'slower';
  return [`### ${city}: ${sum}`,'','| | Before | After | Change |','|---|---:|---:|---:|',
    `| Frames per second | ${fps(b.frame)} | ${fps(a.frame)} | ${shift(faster,true)} |`,
    ...(card ? [`| Graphics card per frame | ${ms(b.card)} | ${ms(a.card)} | ${shift(a.card/b.card-1,false)} |`] : [])].join('\n');
}

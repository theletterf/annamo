/** Refresh the nearby build queue and prefetch one more file along the route. */
export function planTiles(tiles,x,z,lead,settling,now=performance.now()) {
  // Fetch ahead even while the GPU is still receiving the previous tile.
  // Re-plan on a turn or after a short ride, with a small cache for U-turns.
  // The build search extends 190 m and projected distances pay a 60 m
  // penalty. A farther aim can skip the next square entirely at jet speed.
  const scale=Math.min(1,250/(Math.hypot(...lead)||1));
  const dx=lead[0]*scale, dz=lead[1]*scale;
  const key=[x,z,dx,dz].map(v=>Math.round(v/18)).join();
  if (key!==tiles.plan || now-tiles.planned>1000 || settling) {
    tiles.plan=key; tiles.planned=now;
    const want=tiles.wanted(x,z,tiles.near+Math.min(190,Math.hypot(dx,dz)));
    for(const row of want) {
      const [dist,i,j]=row;
      // Nearby geometry always wins, even when riding backwards.
      row[0]=Math.min(dist, tiles.far(i,j,x+dx,z+dz)+60);
    }
    tiles.queue=want.filter(r=>r[0]<tiles.near).sort((a,b)=>a[0]-b[0]);
    for(const [,i,j] of tiles.queue) tiles.file(i,j).t=now;
    if(!settling) for(const [,i,j] of tiles.wanted(x+dx*1.6,z+dz*1.6,tiles.near+45)){
      const id=(i>>1)+'_'+(j>>1);
      if(!tiles.files.has(id)){ tiles.file(i,j).t=now; break; }
      tiles.files.get(id).t=now;
    }
    for(const [id,f] of tiles.files)
      if(f.d && f.t!==now && (now-f.t>15000 || tiles.files.size>16)) tiles.files.delete(id);
  }
}

/** Milliseconds left for streaming after input and simulation. Keep making
 * progress even on a busy frame, reserving most of the interval for drawing. */
export function mobileBuildBudget(interval, elapsed, rate) {
  const target = 1000 / rate;
  const cap = interval > target * 1.4 ? .8 : rate === 30 ? 2 : 1.6;
  return Math.max(.4, Math.min(cap, target * .48 - elapsed));
}

/* Every shop of the city, by squares of 10 m: numbers in flat lists, and an object only for those in a square that was asked for. */
const key = (x,z) => Math.floor(x/10)*4096 + Math.floor(z/10);
let shops = {keys:new Int32Array(0)};
const met = new Map();

export function setTrades(rows) {
  met.clear();
  const where=Int32Array.from(rows,([a,b]) => key(a/10,b/10));
  const order=Uint32Array.from(rows.keys()).sort((i,j) => where[i]-where[j] || i-j), of=(k,List) => List.from(order,i => rows[i][k]);
  shops={keys:where.sort(), x:of(0,Int32Array), z:of(1,Int32Array), type:of(2,Array), name:of(3,Array)};
}
function shopsIn(k) {
  if (met.has(k)) return met.get(k);
  const {keys}=shops, found=[];
  let lo=0, hi=keys.length;
  while (lo<hi) { const mid=(lo+hi)>>1; if (keys[mid]<k) lo=mid+1; else hi=mid; }
  for (;keys[lo]===k;lo++) found.push({x:shops.x[lo]/10,z:shops.z[lo]/10,type:shops.type[lo],name:shops.name[lo]});
  if (found.length) met.set(k,found);
  return found;
}

// Match from the record to the bay, so a long frontage gets just one name.
// Search only the narrow strip along this wall. Oblique corner bays are valid.
export function frontage(x,z,dx,dz,w,count,used) {
  const match = new Map();
  for (let j=0;j<count;j++) {
    const a=x-dx*w*(j+.5), b=z-dz*w*(j+.5);
    let best=3.35;
    for (let i=-1;i<=1;i++) for (let k=-1;k<=1;k++) {
      for (const r of shopsIn(key(a+i*10,b+k*10))) {
        if (used.has(r)) continue;
        const u=r.x-a, v=r.z-b, d=Math.hypot(u,v);
        if (d>=best || Math.abs(u*dx+v*dz)>w*.5 || Math.abs(u*dz-v*dx)>2.6) continue;
        best=d;
        match.set(j,r);
      }
    }
    if (match.has(j)) used.add(match.get(j));
  }
  return match;
}

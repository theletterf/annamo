import * as city from '#city/facts';

// Quarter-hour intervals and the Sunday closure flag share one signed short
// on shop glass, signs and spill.
const SUNDAY_CLOSED = 16384;
const closed = new Set(city.RHYTHMS?.sundayClosed);
export const restDay = {value:0}, homeActivity = {value:-1};
export const cityHour={value:16.8}, moment={value:0};
export function schedule(type,room,seed){
  if(type===26) return -1;
  if(type===5 && seed%8===0) return -2; // occasional duty pharmacy
  const [start,end]=type===0 ? (room===1?[11,26]:room===2?[7,21]:[12,24])
    :type===1?[6,20]:type===9?[8,22]:type===23?[11,25]:type===5?[9,21]
    :[10,11,12,13,19,27].includes(type)?[8,19]:[9.5,20.5];
  return -((start*4+seed%5-2)*128+end*4+(seed>>3)%5-2+(closed.has(type)?SUNDAY_CLOSED:0));
}
export function openness(code,h,sunday=restDay.value){
  if(code===-1) return 0;
  if(code>=0 || code===-2) return 1;
  if(sunday && -code>=SUNDAY_CLOSED) return 0;
  const interval=-code%SUNDAY_CLOSED;
  const start=Math.floor(interval/128)/4, end=(interval%128)/4;
  const a=(h-start+36)%24-12;
  const b=(end-h+36)%24-12;
  if(Math.abs(a)<.25 || Math.abs(b)<.25)
    return Math.max(0,Math.min(1,.5+2*(Math.abs(a)<.25?a:b)));
  return (h-start+24)%24<end-start?1:0;
}
export const kioskOpen=h=>h>=7 && h<21;
export const hoursGLSL=`
uniform float uCityHour,uRestDay;
float openFor(float code){
  if(code==-1.) return 0.;
  if(code>=0. || code==-2.) return 1.;
  if(uRestDay>.5 && -code>=${SUNDAY_CLOSED}.) return 0.;
  float interval=mod(-code,${SUNDAY_CLOSED}.);
  float start=floor(interval/128.)*.25, end=mod(interval,128.)*.25;
  float a=mod(uCityHour-start+36.,24.)-12., b=mod(end-uCityHour+36.,24.)-12.;
  if(abs(a)<.25 || abs(b)<.25) return clamp(.5+2.*(abs(a)<.25?a:b),0.,1.);
  return mod(uCityHour-start+24.,24.)<end-start?1.:0.;
}`;

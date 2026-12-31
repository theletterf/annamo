// One glass for windows, shopfronts and vehicles. A coated double pane throws
// back about a fifth of the street head-on and nearly all of it at a slant;
// what is left of the view inside is tinted. The reflection is the street probe that
// every material samples already, so stronger glass costs nothing extra.
export const SHINE='.22';
// Vehicles wear privacy glass: it mirrors less than a building's and lets little
// of the cabin through, so windows read as dark from the street.
export const VEHICLE_SHINE='.11';
// What is left of the pane's own color under the sun.
export const VEHICLE_TINT='.35';
// Shop windows by day mirror the street more and show less of the room, which
// is dim against the daylight outside. After dark the lit shop shows through.
export const SHOP_SHINE={day:'.24',night:'.105'};
export const SHOP_SHOWS={day:'.22',night:'1.'};

/** Put after `lights_physical_fragment`; `amount` is a GLSL float, 1 on glass; `shine` says how much it throws back. */
export const reflects=(amount,shine=SHINE)=>`#include <lights_physical_fragment>
  material.specularColor=mix(material.specularColor,vec3(${shine})+vec3(0.,0.,.012),${amount});
  material.specularColorBlended=mix(material.specularColorBlended,vec3(${shine})+vec3(0.,0.,.012),${amount});`;

/** How much of the inside comes through, seen at this slant. */
export const through=`float letThrough(vec3 n,vec3 eye) {
  float slant=1.-clamp(abs(dot(n,eye)),0.,1.), s2=slant*slant;
  return (1.-${SHINE})*(1.-s2*s2*slant);
}
float shopShine(float night) { return mix(${SHOP_SHINE.day},${SHOP_SHINE.night},night); }
float shopShows(float night) { return mix(${SHOP_SHOWS.day},${SHOP_SHOWS.night},night); }
`;

/** Metres within which the far town wears the photograph itself. */
const FAR = 9000;
// A little lead gives downloads, transcoding and GPU upload time before
// the photo reaches the usual drawing distance. Keep the extra reach local
// to the rider so the whole city's photographs do not load at startup.
export function aerialDistance(rect, x, z, lead) {
  const distance = Math.hypot(
    Math.max(rect[0] - x, 0, x - rect[2]),
    Math.max(rect[1] - z, 0, z - rect[3])
  );
  return distance <= FAR + lead ? distance : Infinity;
}

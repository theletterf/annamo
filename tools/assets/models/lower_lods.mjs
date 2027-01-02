/* Rebuild the distant bodies from the closest shipped mesh, using the
   existing wheels and triangle targets for each distance. */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { close, open, thin } from './polish.mjs';

const [, , source, destination, ...names] = process.argv;
if (!source || !destination || !names.length) {
  throw Error('Usage: node tools/assets/models/lower_lods.mjs FROMDIR TODIR NAME [NAME ...]');
}
for (const name of names) {
  const file = name + '.json';
  const car = JSON.parse(readFileSync(join(source, file)));
  const near = open(car.lods[0][0], car.fine);
  for (const lod of car.lods.slice(1)) {
    const distant = open(lod[0], car.fine);
    lod[0] = close(await thin(near, distant), car.fine);
  }
  writeFileSync(join(destination, file), JSON.stringify(car));
}

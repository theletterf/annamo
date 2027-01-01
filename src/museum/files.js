/* Where the museums of a city keep their rooms and pictures. */
const HOME = './museums/';
async function json(name) {
  const answer = await fetch(HOME + name);
  if (!answer.ok) throw Error('missing ' + name);
  return answer.json();
}
/** The museums there are. A city without any has no such file. */
export const loadMuseums = () => json('index.json').catch(() => null);
/** The rooms and paintings of one. */
export const loadMuseum = id => json(id + '/museum.json');
/** One size of a painting: `small`, `room`, or a square of the full picture as `<column>_<row>`. */
export const pictureOf = (museum, work, size) => `${HOME}${museum}/${work}/${size}.webp`;
/** The photograph of a wall or a ceiling. */
export const roomPhoto = (museum, id) => `${HOME}${museum}/rooms/${id}.webp`;
/** The scan of a sculpture, packed by tools/city.mjs. */
export const sculptureOf = (museum, id) => `${HOME}${museum}/sculptures/${id}.mesh`;

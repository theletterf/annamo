// Tile 1, measured in metres inward from the end of the entrance.
// Coordinates are [right, up, inward] and follow the photograph before mirroring.
// Texture rectangles are [left, bottom, right, top] in the original tile.
export const BAR_INTERIOR = {
  tile: 1,
  width: 2.4,
  size: [1.32, 2.65, 6.2], // half-width, ceiling, rear wall
  doorway: {
    x: .28, width: .92, height: 2.17, recess: .64,
  },
  shelves: {
    x: -1.32, y: 1.18, depth: .23, start: .36, end: 5.38, rows: 4, rise: .33,
  },
  counter: {
    min: [-1.13, 0, .56], max: [-.31, .99, 5.45], overhang: .075, top: 1.065,
  },
  taps: {
    x: -.65, y: 1.065, z: 1.55, count: 3, spacing: .19,
  },
  stools: {
    x: -.02, height: .71, start: .97, count: 4, spacing: .83,
  },
  pendants: {
    x: -.15, height: 2.01, start: 1.34, count: 3, spacing: 1.44,
  },
  wall: {
    x: 1.32, frames: 3, start: 1.24, spacing: 1.56, height: 1.68,
  },
  patches: [
    [.88, .036, .956, .133],   // patterned floor
    [.64, .89, .746, .96],  // ceiling boards
    [.94, .54, .955, .57],  // wall plaster
    [.762, .36, .917, .706],   // rear doorway
    [.137, .648, .277, .755],   // bottles above a shelf
    [.06, .095, .23, .334], // counter panels
    [.02, .409, .24, .425], // polished counter edge
    [.53, .241, .61, .26],  // worn seat leather
  ],
};

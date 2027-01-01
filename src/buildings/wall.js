import { THREE } from '../shared/util.js';
import { LAY } from './facadeSheets.js';
export const WHITE = new THREE.Color('#fff');
export const hexOf = c => '#' + c.getHexString();
/** One wall of a house. Seen from outside, left is the wall's end and right its start: `s` counts metres from the left. */
export class Wall {
  constructor(site, house, [x0, z0, x1, z1, lo, kind], len) {
    const dx = (x1 - x0) / len, dz = (z1 - z0) / len;
    Object.assign(this, { site, house, x0, z0, x1, z1, lo, kind, len, dx, dz, nx: dz, nz: -dx, hi: house.h, base: house.u.base });
    this.normal = [this.nx, 0, this.nz]; this.yaw = Math.atan2(this.nx, this.nz);
    this.look = site.look(house.b, house.n, house.pub, house.part); this.color = house.tone ?? this.look.col; this.shell = house.shell;
    this.street = kind === 0; this.grounded = lo < .1;
  }
  /** The place `s` metres along, `out` before the wall and `y` above the floor of the house. */
  at(s, out, y) { return [this.x1 - this.dx * s + this.nx * out, y, this.z1 - this.dz * s + this.nz * out]; }
  /** The same for things that are copied to where they go, with the way they face. */
  spot(s, y, out = 0) { return [...this.at(s, out, y), this.yaw]; }
  /** A piece of wall from `s` to `e` and from `lo` to `hi`, `off` metres before the rest. */
  quad(s, e, lo, hi, u0, v0, u1, v1, lay, vars = 1, color = this.color, off = 0, seed = this.look.seed) {
    this.shell.quad(this.at(s, off, lo), this.at(e, off, lo), this.at(e, off, hi), this.at(s, off, hi), this.normal, u0, v0, u1, v1, lay, vars, seed, color, lay === LAY.party || off ? 0 : this.look.stuff + (lay < LAY.court ? 8 * (this.dress || 0) : 0));
  }
  /** The underside and the top of a ledge along the whole wall that stands out by `out`. */
  soffit(out, y, v, color) { this.shell.quad(this.at(0, 0, y), this.at(this.len, 0, y), this.at(this.len, out, y), this.at(0, out, y), [0, -1, 0], 0, 0, this.len / 3, v, LAY.plain, 1, 0, color); }
  shelf(out, y, v, color) { this.shell.quad(this.at(0, out, y), this.at(this.len, out, y), this.at(this.len, 0, y), this.at(0, 0, y), [0, 1, 0], 0, 0, this.len / 3, v, LAY.plain, 1, 0, color); }
  /** The pavement before the wall. */
  ground(s) { return this.site.t.street(this.x1 - this.dx * s + this.nx * .3, this.z1 - this.dz * s + this.nz * .3) - this.base; }
  /** Plain wall from under the pavement up to `y`. */
  plinth(s, e, y) { const g = Math.min(this.ground(s), this.ground(e), this.ground((s + e) / 2)); if (g < y - .03) this.foundation(s, e, g - .3, y); }
  foundation(s, e, from, y) { this.quad(s, e, from, y, 0, from / 3, (e - s) / 3, y / 3, LAY.plain, 1, this.color.clone().multiplyScalar(.82)); }
}

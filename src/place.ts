import type { Pixels } from "./pix";
export interface Cell {
  x: number;
  y: number;
}
/** Step on (x, y) and appear in `to`, standing on `at`. */
export interface Door extends Cell {
  id: string;
  to: string;
  at: Cell;
  label: string;
  house?: Cell & { w: number; h: number };
}
export interface Place {
  id: string;
  title: string;
  w: number;
  h: number;
  ground: Int32Array;
  detail: Int32Array;
  base: Int32Array;
  above: Int32Array;
  doors: Door[];
  lights: (Cell & { r: number })[];
  smoke: Cell[];
  start: Cell;
  signs: (Cell & { text: string })[];
}
export const COLUMNS = 32;
export const T = 16;
export const LAYERS = ["ground", "detail", "base", "above"] as const;
export interface Town extends Cell {
  name: string;
  type: string;
  population: number;
}

export interface World {
  seed: string;
  name: string;
  places: Place[];
  towns: Town[];
  tiles: { list: { name: string; solid: boolean }[]; sheet: Pixels };
  map: Pixels;
}
export const emptyPlace = (id: string, title: string, w: number, h: number): Place => {
  const l = () => new Int32Array(w * h);
  return {
    id,
    title,
    w,
    h,
    ground: l(),
    detail: l(),
    base: l(),
    above: l(),
    doors: [],
    lights: [],
    smoke: [],
    start: { x: 0, y: 0 },
    signs: [],
  };
};
/** What stops you is what the tiles say: the game, Godot and Tiled read the same thing. */
export const solidAt = (
  t: { list: { solid: boolean }[] },
  p: Place,
  x: number,
  y: number,
): boolean => {
  if (x < 0 || y < 0 || x >= p.w || y >= p.h) return true;
  const i = y * p.w + x,
    s = (n: number) => n > 0 && t.list[n - 1].solid;
  return !p.ground[i] || s(p.ground[i]) || s(p.detail[i]) || s(p.base[i]);
};

export const STEP = [
  [0, 1],
  [0, -1],
  [1, 0],
  [-1, 0],
];
/** Every cell you can reach from here, with the way back. */
export const reach = (
  w: number,
  h: number,
  from: Cell,
  solid: (x: number, y: number) => boolean,
): Int32Array => {
  const back = new Int32Array(w * h).fill(-1),
    queue = [from.y * w + from.x];
  back[queue[0]] = queue[0];
  for (let k = 0; k < queue.length; k++) {
    const x = queue[k] % w,
      y = Math.floor(queue[k] / w);
    for (const [dx, dy] of STEP) {
      const a = x + dx,
        b = y + dy,
        i = b * w + a;
      if (a >= 0 && b >= 0 && a < w && b < h && back[i] < 0 && !solid(a, b)) {
        back[i] = queue[k];
        queue.push(i);
      }
    }
  }
  return back;
};

export const indexOf = (p: Place, c: Cell) => c.y * p.w + c.x;
export const inside = (p: Place, c: Cell) => c.x >= 0 && c.y >= 0 && c.x < p.w && c.y < p.h;
// Door cells end a walk. A route cannot pass through one to reach another.
export function walkable(
  tiles: { list: { solid: boolean }[] },
  p: Place,
  from: Cell,
  target?: Cell,
) {
  const doors = new Set(p.doors.map((d) => indexOf(p, d)));
  if (target) doors.delete(indexOf(p, target));
  return reach(p.w, p.h, from, (x, y) => solidAt(tiles, p, x, y) || doors.has(y * p.w + x));
}

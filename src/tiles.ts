import { C } from "./palette";
import { hash, Pix } from "./pix";
import { T } from "./place";
export interface Tile {
  name: string;
  pix: Pix;
  solid: boolean;
}
/** Every tile the world uses, painted the first time it is asked for. */
export class Tiles {
  list: Tile[] = [];
  private at = new Map<string, number>();
  /** Index + 1; 0 means empty. */
  get(name: string, solid: boolean, paint: (p: Pix) => void): number {
    const known = this.at.get(name);
    if (known) return known;
    const pix = new Pix(T, T);
    paint(pix);
    this.list.push({ name, pix, solid });
    this.at.set(name, this.list.length);
    return this.list.length;
  }
  /** A drawing larger than one tile, cut in rows. Empty tiles are left out. */
  stamp(
    name: string,
    w: number,
    h: number,
    solid: (x: number, y: number) => boolean,
    paint: (p: Pix) => void,
  ): number[] {
    const first = this.at.get(name + ":cut");
    if (first) return this.cuts[first - 1];
    const big = new Pix(w * T, h * T),
      out: number[] = [];
    paint(big);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const pix = new Pix(T, T);
        pix.put(big, 0, 0, x * T, y * T, T, T);
        out.push(
          pix.d.some((c) => c)
            ? this.get(`${name}/${x},${y}`, solid(x, y), (p) => p.put(pix, 0, 0))
            : 0,
        );
      }
    this.cuts.push(out);
    this.at.set(name + ":cut", this.cuts.length);
    return out;
  }
  private cuts: number[][] = [];
  sheet(columns = 32): Pix {
    const p = new Pix(columns * T, Math.ceil(this.list.length / columns) * T);
    this.list.forEach((t, i) => p.put(t.pix, (i % columns) * T, Math.floor(i / columns) * T));
    return p;
  }
}

// ---- ground -------------------------------------------------------------
export type Land = "grass" | "wood" | "sand" | "snow" | "marsh" | "high" | "peak";
const LAND: Record<Land, [base: number, dark: number, light: number, deep: number]> = {
  grass: [C.green[3], C.green[2], C.green[4], C.green[1]],
  wood: [C.green[2], C.green[1], C.green[3], C.green[0]],
  sand: [C.sand[2], C.sand[1], C.sand[3], C.sand[0]],
  snow: [C.snow[2], C.snow[1], C.snow[3], C.snow[0]],
  marsh: [C.moss[2], C.moss[1], C.moss[3], C.moss[0]],
  high: [C.moss[2], C.moss[1], C.moss[3], C.moss[0]],
  peak: [C.snow[2], C.snow[1], C.snow[3], C.snow[0]],
};

const TUFT = [".l.l.", "lbl.l", ".bbb."];
const paintLand = (p: Pix, land: Land, v: number) => {
  const [base, dark, light] = LAND[land];
  p.r(0, 0, T, T, base);
  if (!v) return;
  const many = v < 5 ? 1 : v < 9 ? 2 : 0;
  for (let k = 0; k < many; k++) {
    const x = 1 + Math.floor(hash(v, k, 1) * 10),
      y = 2 + Math.floor(hash(v, k, 2) * 10);
    if (land === "sand" || land === "snow" || land === "peak") {
      p.r(x, y, 4, 1, dark);
      p.r(x + 1, y - 1, 2, 1, light);
    } else if (v % 3 === 1) {
      p.r(x, y, 3, 1, dark);
      p.p(x + 1, y - 1, light);
    } else p.art(x, y, TUFT, { l: light, b: dark });
  }
  if (v === 9) {
    p.r(4, 6, 2, 1, dark);
    p.r(10, 11, 3, 1, dark);
    p.r(9, 3, 1, 1, light);
  }
  if (v === 10) {
    p.r(3, 3, 5, 1, dark);
    p.r(5, 4, 5, 1, dark);
    p.r(8, 12, 4, 1, light);
  }
  if (v === 11 && land === "grass")
    for (const [x, y, c] of [
      [3, 4, C.snow[3]],
      [11, 9, C.gold[3]],
      [6, 12, C.plum[4]],
    ] as const) {
      p.r(x, y + 1, 1, 2, dark);
      p.p(x - 1, y, c);
      p.p(x + 1, y, c);
      p.p(x, y - 1, c);
      p.p(x, y + 1, c);
      p.p(x, y, C.gold[2]);
    }
};
/** Which of the eight neighbours are of the same kind. */
export type Same = (dx: number, dy: number) => boolean;
export const maskOf = (same: Same): number =>
  [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
    [1, -1],
    [1, 1],
    [-1, 1],
    [-1, -1],
  ].reduce((m, [x, y], i) => m | (same(x, y) ? 1 << i : 0), 0);
const WOB = [0, 0, 1, 1, 2, 1, 1, 0, 0, -1, -1, 0, 1, 1, 0, 0];
/** Pixels to the closest edge of the shape, with round corners, and whether that edge is to the north. */
const depth = (m: number, x: number, y: number, r = 6): [number, boolean] => {
  const n = m & 1 ? 99 : y + 0.5 + WOB[x],
    e = m & 2 ? 99 : 15.5 - x + WOB[(y + 5) & 15],
    s = m & 4 ? 99 : 15.5 - y + WOB[(x + 9) & 15],
    w = m & 8 ? 99 : x + 0.5 + WOB[(y + 2) & 15];
  const both = (a: number, b: number) =>
    a > 90 || b > 90 ? 99 : r - Math.hypot(Math.max(0, r - a), Math.max(0, r - b));
  let d = Math.min(n, e, s, w, both(n, e), both(n, w), both(s, e), both(s, w)),
    north = n < 90 && n <= Math.min(e, w) - 1;
  const spot = (bit: number, a: number, b: number, cx: number, cy: number, up: boolean) => {
    if (m & a && m & b && !(m & bit)) {
      const q = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) + (up ? 1.2 : 0.5);
      if (q < d) {
        d = q;
        north = false;
      }
    }
  };
  spot(16, 1, 2, 16, 0, true);
  spot(32, 4, 2, 16, 16, false);
  spot(64, 4, 8, 0, 16, false);
  spot(128, 1, 8, 0, 0, true);
  return [d, north];
};
/** Ground, with the fringe of the taller ground beside it. */
export const landTile = (t: Tiles, land: Land, v: number, over?: Land, m = 255) =>
  t.get(`land-${land}-${v}${over ? `-${over}-${m}` : ""}`, false, (p) => {
    paintLand(p, land, v);
    if (!over) return;
    const [base, dark, light] = LAND[over];
    for (let y = 0; y < T; y++)
      for (let x = 0; x < T; x++) {
        const [d] = depth(m, x, y, 7),
          cut = 3.6 + ((x * 5 + y * 3) % 4 === 0 ? 1.4 : 0);
        if (d < cut) p.p(x, y, d < cut - 1.6 ? base : (x + y) % 3 ? dark : light);
      }
  });

export const waterTile = (t: Tiles, m: number, land: Land | undefined, v: number) =>
  t.get(`water-${land ?? "deep"}-${m}-${v}`, true, (p) => {
    const [base, dark, light] = LAND[land ?? "grass"],
      W = C.water,
      soft = land === "sand" || land === "snow";
    for (let y = 0; y < T; y++)
      for (let x = 0; x < T; x++) {
        const [d, north] = depth(m, x, y);
        const bank = north ? 7 : 2.6;
        const wet = ((x * 3 + y * 7) & 3) === 0;
        if (!land) {
          p.p(x, y, d < (wet ? 7 : 5) ? W[2] : W[1]);
          continue;
        }
        const c =
          d < 1.4
            ? base
            : d < 2.2
              ? north
                ? light
                : dark
              : d < bank
                ? soft
                  ? C.sand[d < 4 ? 1 : 0]
                  : C.brown[d < 4 ? 3 : 2]
                : d < bank + 1.1
                  ? W[4]
                  : d < bank + (wet ? 6 : 5)
                    ? W[3]
                    : W[2];
        p.p(x, y, c);
      }
    if (m === 255) {
      if (v < 3) {
        const y = 3 + v * 4,
          x = 1 + v * 3;
        p.r(x, y, 6, 1, W[3]);
        p.r(x + 1, y + 1, 7, 1, W[1]);
      }
      if (v === 3) {
        p.r(8, 5, 4, 1, W[3]);
        p.r(2, 11, 3, 1, W[3]);
        p.p(12, 4, W[4]);
      }
      if (v === 4) {
        p.r(3, 9, 8, 1, W[1]);
        p.r(5, 8, 4, 1, W[3]);
      }
    }
  });

export const pathTile = (t: Tiles, m: number, land: Land, v: number, lane: boolean) =>
  t.get(`path-${lane ? "lane-" : ""}${land}-${m}-${v}`, false, (p) => {
    paintLand(p, land, v % 3);
    const B = C.brown,
      dirt = land === "sand" ? C.sand[1] : B[4],
      low = land === "sand" ? C.sand[0] : B[3],
      hi = land === "sand" ? C.sand[2] : B[5],
      cut = lane ? 2.4 : 1;
    for (let y = 0; y < T; y++)
      for (let x = 0; x < T; x++) {
        const [d] = depth(m, x, y, 7);
        if (d > cut + 1.2) p.p(x, y, dirt);
        else if (d > cut) p.p(x, y, low);
      }
    for (let k = 0; k < 3; k++) {
      const x = 2 + Math.floor(hash(v, k, 5) * 11),
        y = 2 + Math.floor(hash(v, k, 6) * 11);
      if (depth(m, x, y)[0] < 5) continue;
      if (k === 0) {
        p.r(x, y, 3, 1, hi);
        p.r(x, y + 1, 3, 1, low);
      } else p.r(x, y, 2, 1, k === 1 ? low : hi);
    }
  });
export const bridgeTile = (t: Tiles, across: boolean, first: boolean, last: boolean) =>
  t.get(`bridge-${across ? "h" : "v"}-${+first}${+last}`, false, (p) => {
    const B = C.brown;
    p.r(0, 0, T, T, B[3]);
    for (let k = 0; k < 4; k++) {
      if (across) {
        p.r(k * 4, 0, 3, T, k % 2 ? B[3] : B[4]);
        p.r(k * 4 + 3, 0, 1, T, B[1]);
        p.p(k * 4 + 1, 2, B[1]);
        p.p(k * 4 + 1, 13, B[1]);
      } else {
        p.r(0, k * 4, T, 3, k % 2 ? B[3] : B[4]);
        p.r(0, k * 4 + 3, T, 1, B[1]);
        p.p(2, k * 4 + 1, B[1]);
        p.p(13, k * 4 + 1, B[1]);
      }
    }
    if (across) {
      if (first) {
        p.r(0, 0, T, 2, B[1]);
        p.r(0, 0, T, 1, B[2]);
        p.r(6, 0, 3, 5, B[2]);
      }
      if (last) {
        p.r(0, 13, T, 2, B[2]);
        p.r(0, 15, T, 1, C.water[0]);
        p.r(6, 10, 3, 5, B[3]);
      }
    } else {
      if (first) {
        p.r(0, 0, 2, T, B[2]);
        p.r(0, 5, 3, 4, B[3]);
      }
      if (last) {
        p.r(14, 0, 2, T, B[2]);
        p.r(13, 5, 3, 4, B[3]);
      }
    }
  });

/** The top of the high ground: grass that hangs over the rock. */
export const highTile = (t: Tiles, m: number, land: Land, v: number) =>
  t.get(`high-${land}-${m}-${v}`, true, (p) => {
    paintLand(p, land, v);
    const [, dark, light, deep] = LAND[land];
    for (let y = 0; y < T; y++)
      for (let x = 0; x < T; x++) {
        const [d, north] = depth(m, x, y, 5);
        if (d < 1.3) p.p(x, y, north ? C.stone[1] : C.stone[0]);
        else if (d < 2.6) p.p(x, y, north ? light : dark);
        else if (d < 3.4 && !north) p.p(x, y, light);
      }
    void deep;
  });
/** Rock face under the high ground; `row` 0 is the upper half. */
export const faceTile = (
  t: Tiles,
  row: 0 | 1,
  west: boolean,
  east: boolean,
  land: Land,
  foot: Land | "water",
  v: number,
) =>
  t.get(`cliff-${land}-${foot}-${row}${+west}${+east}-${v}`, true, (p) => {
    const S = C.stone,
      [, dark, light] = LAND[land];
    if (foot === "water") p.r(0, 0, T, T, C.water[2]);
    else paintLand(p, foot, 0);
    for (let x = 0; x < T; x++) {
      const col = Math.floor((x + (v % 3)) / 4),
        k = hash(col, v, 3),
        in0 = west ? 2 + WOB[x] : 0,
        in1 = east ? 14 : T;
      if (x < in0 || x >= in1) continue;
      const drop = Math.floor(hash(x >> 1, v, 8) * 3);
      for (let y = 0; y < (row ? 14 + (drop >> 1) : T); y++) {
        const edge = (x + (v % 3)) % 4;
        let c = edge === 0 ? S[0] : edge === 1 ? (k > 0.5 ? S[3] : S[2]) : k > 0.75 ? S[2] : S[1];
        const crack = (y + Math.floor(k * 9)) % 9;
        if (crack === 0) c = S[0];
        else if (crack === 1 && edge > 0) c = S[row ? 2 : 3];
        if (row && y > 10) c = edge === 0 || crack === 0 ? S[0] : S[1];
        p.p(x, y, c);
      }
      if (!row) {
        const lip = 3 + drop;
        for (let y = 0; y < lip; y++) p.p(x, y, y === lip - 1 ? dark : light);
        p.p(x, lip, S[0]);
      }
    }
    if (west) for (let y = 0; y < 14; y++) p.p(2 + (y & 3 ? 0 : 1), y, S[0]);
    if (east) for (let y = 0; y < 14; y++) p.p(13, y, S[0]);
    if (row) {
      if (foot === "water") {
        p.r(1, 14, 14, 1, C.water[4]);
        p.r(0, 15, T, 1, C.water[3]);
      } else for (let x = 0; x < T; x += 3) p.r(x + (v & 1), 13 + (x % 2), 2, 2, LAND[foot][1]);
    }
  });

// ---- things that grow ---------------------------------------------------
const leaves = (
  p: Pix,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  ramp: number[],
  s: number,
) => {
  p.o(cx, cy, rx, ry, ramp[0]);
  p.o(cx - 0.5, cy - 1, rx - 1.3, ry - 1.6, ramp[1]);
  for (let k = 0; k < rx * 3; k++) {
    const a = hash(k, s, 1) * 6.28,
      q = Math.sqrt(hash(k, s, 2)),
      x = cx + Math.cos(a) * q * (rx - 3),
      y = cy - 1.5 + Math.sin(a) * q * (ry - 3);
    const lit = (cx - x) / rx + (cy - y) / ry > 0.05;
    p.o(x, y, 2.4, 1.7, lit ? ramp[2] : ramp[1]);
    if (lit) {
      p.r(Math.round(x) - 1, Math.round(y) - 2, 2, 1, ramp[3]);
    }
  }
};
export type Plant = "oak" | "gold" | "pink" | "pine" | "snowpine" | "palm";
export const treeStamp = (t: Tiles, kind: Plant, v: number) =>
  t.stamp(
    `tree-${kind}-${v}`,
    2,
    3,
    (_, y) => y === 2,
    (p) => {
      const G = C.green,
        B = C.brown;
      for (let x = 4; x < 29; x++)
        for (let y = 40; y < 47; y++)
          if (((x - 16) / 12) ** 2 + ((y - 43) / 3.4) ** 2 < 1 && (x + y) % 2) p.p(x, y, C.shade);
      if (kind === "pine" || kind === "snowpine") {
        p.r(14, 36, 4, 8, B[1]);
        p.r(15, 36, 1, 8, B[2]);
        const R =
          kind === "pine" ? [G[0], G[1], G[2], G[3]] : [C.moss[0], C.moss[1], C.snow[1], C.snow[3]];
        [
          [4, 5],
          [12, 8],
          [21, 10.5],
          [30, 13],
        ]
          .reverse()
          .forEach(([y, w], i) => {
            for (let j = 0; j < 13; j++) {
              const half = Math.min(w, 1 + (j * w) / 11);
              for (let x = Math.floor(16 - half); x < 16 + half; x++) {
                const jag = j > 9 && (x + i) % 4 < 2;
                if (jag && j > 11) continue;
                p.p(
                  x,
                  y + j - 3,
                  j > 9
                    ? R[0]
                    : x < 16 - half * 0.1 && j > 1
                      ? (x + j) % 5 === 0
                        ? R[3]
                        : R[2]
                      : R[1],
                );
              }
            }
          });
        return;
      }
      if (kind === "palm") {
        for (let y = 16; y < 44; y++) {
          const x = 15 + Math.round(Math.sin(y / 12) * 2);
          p.r(x, y, 3, 1, y % 4 ? B[3] : B[1]);
          p.p(x, y, B[4]);
        }
        for (const [dx, dy] of [
          [-13, 4],
          [13, 4],
          [-11, -5],
          [11, -5],
          [-5, 10],
          [6, 10],
        ])
          for (let k = 0; k < 14; k++) {
            const q = k / 13,
              x = 16 + dx * q,
              y = 14 + dy * q - Math.sin(q * 3) * 5;
            p.r(Math.round(x) - 1, Math.round(y), 3, 2, q > 0.6 ? G[2] : G[3]);
            p.p(Math.round(x), Math.round(y) - 1, G[4]);
          }
        return;
      }
      const R =
        kind === "oak"
          ? v % 2
            ? [G[0], G[1], G[2], G[3]]
            : [G[1], G[2], G[3], G[4]]
          : kind === "gold"
            ? [C.red[1], C.gold[1], C.gold[2], C.gold[3]]
            : [C.plum[1], C.plum[2], C.plum[3], C.plum[4]];
      p.r(13, 32, 6, 11, B[1]);
      p.r(14, 32, 2, 11, B[2]);
      p.p(12, 42, B[1]);
      p.p(19, 42, B[1]);
      p.r(15, 32, 1, 8, B[3]);
      p.r(11, 42, 4, 2, B[1]);
      p.r(16, 42, 5, 2, B[1]);
      leaves(p, 16, 26, 11, 8, R, v + 3);
      leaves(p, 9, 21 + v, 8, 7, R, v);
      leaves(p, 23, 23 - v * 2, 8, 8, R, v + 7);
      leaves(p, 14 + v, 16, 10, 9, R, v + 5);
      leaves(p, 18 - v * 3, 10 + v, 8, 7, R, v + 13);
      if (kind === "oak") {
        for (const [x, y] of [
          [8, 17],
          [16, 8],
          [21, 16],
          [13, 22],
        ]) {
          p.r(x - v, y, 3, 1, G[4]);
          p.r(x - v + 1, y - 1, 2, 1, G[5]);
        }
      }
    },
  );
export const bushTile = (t: Tiles, kind: string, v: number) =>
  t.get(`small-${kind}-${v}`, kind !== "reed" && kind !== "fern", (p) => {
    const G = C.green,
      S = C.stone;
    if (kind === "rock") {
      p.r(3, 13, 11, 2, C.shade);
      p.o(8, 9, 6, 5, S[0]);
      p.o(7.6, 8.4, 5, 4, S[2]);
      p.r(5, 5 + (v & 1), 4, 2, S[4]);
      p.r(9, 8, 3, 1, S[1]);
      return;
    }
    if (kind === "reed") {
      for (let k = 0; k < 5; k++) {
        const x = 2 + k * 3,
          h = 7 + Math.floor(hash(k, v) * 6);
        p.r(x, 15 - h, 1, h, G[2]);
        p.r(x, 14 - h, 1, 3, C.brown[2]);
      }
      return;
    }
    if (kind === "fern") {
      for (let k = 0; k < 6; k++) {
        p.r(3 + k, 12 - k, 2, 1, G[3]);
        p.r(12 - k, 12 - k, 2, 1, G[2]);
      }
      p.r(7, 8, 2, 6, G[1]);
      return;
    }
    p.r(3, 13, 11, 2, C.shade);
    leaves(p, 8, 9, 7, 6, [G[0], G[1], G[2], G[3]], v);
    if (kind === "berry")
      for (const [x, y] of [
        [4, 8],
        [9, 6],
        [11, 10],
        [7, 11],
      ]) {
        p.r(x, y, 2, 2, C.red[2]);
        p.p(x, y, C.red[4]);
      }
  });

// ---- buildings ----------------------------------------------------------
export interface HouseLook {
  role: string;
  w: number;
  h: number;
  door: number;
  variant: number;
}
const ROOF: Record<string, number[]> = {
  house: C.red,
  inn: C.gold,
  workshop: C.slate,
  warehouse: C.brown.slice(0, 5),
  chapel: C.slate,
  library: C.plum,
  clinic: C.moss,
  barracks: C.stone,
};
export const roofFor = (role: string, v: number) =>
  role === "house" ? [C.red, C.red, C.plum, C.gold][v % 4] : (ROOF[role] ?? C.red);
export const houseStamp = (t: Tiles, b: HouseLook) =>
  t.stamp(
    `${b.role}-${b.w}x${b.h}-${b.door}-${b.variant}`,
    b.w,
    b.h + 1,
    (x, y) => y > 0 && !(y === b.h && x === b.door),
    (p) => paintHouse(p, b),
  );
const paintHouse = (p: Pix, b: HouseLook) => {
  const W = b.w * T,
    H = (b.h + 1) * T,
    R = roofFor(b.role, b.variant),
    B = C.brown,
    L = C.plaster,
    S = C.stone,
    wall = H - 27,
    stone = b.role === "barracks" || b.role === "chapel" || b.role === "library";
  const v = b.variant,
    dx = b.door * T,
    inn = b.role === "inn",
    forge = b.role === "workshop",
    top =
      b.role === "chapel" || b.role === "library" ? 10 : forge ? 20 : inn ? 12 : 14 + (v % 3) * 2;
  // Wall
  for (let y = wall - 4; y < H - 1; y++)
    for (let x = 2; x < W - 2; x++) {
      let c = L[2];
      if (stone) {
        const row = Math.floor(y / 5),
          joint = (x + (row % 2) * 5) % 10 === 0 || y % 5 === 0;
        c = joint ? S[1] : hash(Math.floor((x + (row % 2) * 5) / 10), row, v) > 0.7 ? S[4] : S[3];
      } else if (b.role === "warehouse" || b.role === "workshop")
        c = x % 6 === 0 ? B[1] : x % 6 === 1 ? B[3] : B[2];
      else if (y < wall + 3) c = L[1];
      else if (hash(x >> 1, y >> 1, v) > 0.93) c = L[3];
      p.p(x, y, c);
    }
  for (let x = 2; x < W - 2; x++)
    for (let y = H - 6; y < H - 1; y++) {
      const k = (x + (y > H - 4 ? 3 : 0)) % 7;
      p.p(x, y, k === 0 || y === H - 4 ? S[0] : y === H - 6 || y === H - 3 ? S[2] : S[1]);
    }
  if (!stone) {
    for (const x of [2, W - 5]) {
      p.r(x, wall - 4, 3, 22, B[1]);
      p.r(x, wall - 4, 1, 22, B[2]);
    }
    if (b.role !== "warehouse" && b.role !== "workshop") {
      p.r(2, wall + 9, W - 4, 2, B[1]);
      p.r(2, wall + 9, W - 4, 1, B[2]);
    }
  }
  // Windows, lit from inside
  for (let k = 0; k < b.w; k++) {
    if (k === b.door || (b.role === "warehouse" && k % 2)) continue;
    const x = k * T + 4,
      y = wall + 4;
    if (stone) {
      p.r(x + 1, y - 1, 6, 12, S[0]);
      p.o(x + 4, y, 3, 3, S[0]);
      p.r(x + 2, y, 4, 10, C.lamp[1]);
      p.r(x + 2, y, 2, 5, C.lamp[2]);
      p.r(x + 2, y + 5, 4, 1, S[0]);
    } else {
      p.r(x - 1, y - 1, 10, 11, B[0]);
      p.r(x, y, 8, 9, C.lamp[1]);
      p.r(x, y, 4, 4, C.lamp[2]);
      p.r(x + 5, y + 5, 3, 4, C.lamp[0]);
      p.r(x + 3, y, 1, 9, B[1]);
      p.r(x, y + 4, 8, 1, B[1]);
      if (b.role === "house" && (k + v) % 2) {
        p.r(x - 1, y + 10, 10, 2, B[2]);
        for (let q = 0; q < 5; q++)
          p.r(x - 1 + q * 2, y + 8 + (q % 2), 2, 2, q % 2 ? C.red[3] : C.green[3]);
      }
    }
  }
  // Door
  const wide = b.role === "warehouse";
  p.r(dx + 1, H - 21, 14, 20, B[0]);
  if (!wide) p.o(dx + 8, H - 20, 6.5, 4, B[0]);
  const D = b.role === "house" ? [C.green, C.red, C.slate, C.gold][(v + b.door) % 4] : B.slice(1);
  p.r(dx + 3, H - 20, 10, 19, D[1]);
  if (!wide) p.r(dx + 4, H - 22, 8, 2, D[1]);
  p.r(dx + 3, H - 20, 3, 19, D[2]);
  p.r(dx + 7, H - 20, 1, 19, B[0]);
  p.r(dx + 10, H - 11, 2, 2, C.lamp[2]);
  p.r(dx + 1, H - 2, 14, 2, S[3]);
  p.r(dx + 1, H - 1, 14, 1, S[1]);
  // Roof
  const eave = wall + 1;
  for (let y = top; y < eave; y++) {
    const hip = forge || b.role === "barracks" ? 0 : inn ? 12 : 4 + (v % 3) * 3,
      slope = Math.max(0, Math.round((hip * (eave - y - 4)) / (eave - top))),
      x0 = slope,
      x1 = W - slope;
    const row = Math.floor((y - top) / 5),
      in5 = (y - top) % 5;
    for (let x = x0; x < x1; x++) {
      const tile = Math.floor((x + (row % 2) * 4) / 8),
        joint = (x + (row % 2) * 4) % 8 === 0,
        k = hash(tile, row, v + b.w);
      let c = in5 === 4 ? R[1] : joint && in5 > 1 ? R[1] : k > 0.88 ? R[3] : R[2];
      if (x > x1 - 6 || y >= eave - 6) c = in5 === 4 ? R[0] : R[1];
      if (in5 === 0 && !joint && k > 0.35 && x < x1 - 6) c = R[3];
      if (y < top + 2) c = R[4];
      else if (y === top + 2) c = R[1];
      if (y > eave - 3) c = y === eave - 1 ? R[0] : R[1];
      if (x < x0 + 2 || x >= x1 - 2) c = x === x0 || x === x1 - 1 ? B[0] : x < x0 + 2 ? R[4] : R[1];
      p.p(x, y, c);
    }
  }
  p.r(2, eave, W - 4, 2, C.shade);
  // A gable over the door for the houses people look for
  if (["inn", "library", "chapel", "clinic"].includes(b.role) || (b.role === "house" && v % 2)) {
    const cx = dx + 8,
      half = 13,
      tip = eave - 17;
    for (let y = tip; y < eave + 3; y++)
      for (let x = cx - half; x < cx + half; x++) {
        const q = Math.abs(x + 0.5 - cx),
          lim = (y - tip) * 0.78;
        if (q > lim || x < 0 || x >= W) continue;
        p.p(
          x,
          y,
          q > lim - 1.6 ? B[0] : q > lim - 3.6 ? R[3] : q > lim - 4.6 ? R[0] : stone ? S[4] : L[2],
        );
      }
    if (b.role === "chapel") {
      p.o(cx, eave - 4, 3.4, 3.4, S[0]);
      p.o(cx, eave - 4, 2.4, 2.4, C.lamp[1]);
      p.r(cx - 1, eave - 7, 1, 6, S[0]);
    } else {
      p.r(cx - 3, eave - 7, 6, 6, B[0]);
      p.r(cx - 2, eave - 6, 4, 4, C.lamp[1]);
      p.p(cx - 2, eave - 6, C.lamp[3]);
    }
  }
  // A lantern tower on the inn, visible above its neighbors.
  if (inn) {
    const x = dx + 8;
    p.r(x - 8, 8, 16, 15, B[0]);
    p.r(x - 7, 10, 14, 11, L[2]);
    p.r(x - 5, 11, 10, 9, B[1]);
    for (const i of [-4, -1, 2]) {
      p.r(x + i, 12, 2, 6, C.lamp[1]);
      p.r(x + i, 12, 2, 3, C.lamp[3]);
    }
    for (let j = 0; j < 9; j++) {
      const w = 1 + j;
      p.r(x - w, j + 1, 2 * w, 1, C.red[j === 8 ? 0 : 1]);
      if (j < 8) p.r(x - w, j + 1, w + 1, 1, C.red[3]);
    }
    p.r(x - 1, 0, 2, 3, C.gold[4]);
    p.r(x - 10, 21, 20, 2, B[1]);
    // Scalloped fabric and two posts frame the actual entrance.
    for (const i of [-10, 8]) {
      p.r(x + i, H - 21, 2, 20, B[0]);
      p.r(x + i, H - 19, 1, 16, B[3]);
      p.r(x + i - 1, H - 3, 4, 2, S[1]);
    }
    for (let i = 0; i < 5; i++) {
      const cloth = i % 2 ? L : C.red,
        left = x - 10 + i * 4;
      p.r(left, H - 26, 4, 6, cloth[2]);
      p.r(left, H - 25, 4, 2, cloth[3]);
      p.r(left, H - 21, 4, 2, cloth[1]);
      p.r(left + 1, H - 19, 2, 1, cloth[1]);
    }
  } else if (b.role === "house" && !(v % 2)) {
    const x = dx + 8;
    p.r(x - 6, top + 6, 12, 11, B[0]);
    p.r(x - 5, top + 7, 10, 9, L[1]);
    p.r(x - 3, top + 8, 6, 8, B[1]);
    p.r(x - 2, top + 9, 4, 5, C.lamp[2]);
    p.r(x, top + 9, 1, 5, B[0]);
    for (let j = 0; j < 7; j++) {
      p.r(x - j - 1, top + j, 2 * j + 2, 2, R[0]);
      p.r(x - j, top + j, j + 1, 1, R[4]);
    }
  }
  // Chimney, tower or sign
  if (b.role === "chapel") {
    const x = b.door < b.w / 2 ? W - 20 : 5;
    p.r(x, 8, 14, 30, S[0]);
    p.r(x + 1, 9, 12, 28, S[3]);
    for (let k = 0; k < 6; k++) p.r(x + 1, 13 + k * 5, 12, 1, S[2]);
    p.r(x + 1, 9, 3, 28, S[4]);
    p.r(x + 4, 13, 6, 9, S[0]);
    p.o(x + 7, 13, 3, 2.5, S[0]);
    p.r(x + 5, 15, 4, 4, C.gold[2]);
    p.r(x + 5, 15, 2, 2, C.gold[4]);
    for (let y = 0; y < 9; y++) {
      const h = 1 + y;
      p.r(x + 7 - h, y, h * 2, 1, y > 7 ? R[0] : R[2]);
      p.r(x + 7 - h, y, Math.max(1, h >> 1), 1, R[3]);
    }
  } else if (forge) {
    const x = b.door < b.w / 2 ? W - 12 : 12;
    for (let j = 0; j < 24; j++) {
      const w = 4 + Math.floor(j / 6);
      p.r(x - w, 4 + j, 2 * w, 1, B[0]);
      p.r(x - w + 1, 4 + j, w + 1, 1, j % 4 ? C.red[2] : C.red[1]);
      if (j % 4) p.p(x - (Math.floor(j / 4) % 2) * 2, 4 + j, C.red[1]);
    }
    p.r(x - 6, 4, 12, 4, S[0]);
    p.r(x - 6, 4, 12, 1, S[4]);
    p.r(x - 3, 4, 6, 1, C.ink);
    p.r(dx + 2, H - 19, 12, 18, C.ink);
    p.r(dx + 3, H - 11, 10, 9, C.red[1]);
    p.r(dx + 4, H - 8, 8, 5, C.lamp[0]);
    p.r(dx + 5, H - 6, 6, 3, C.lamp[2]);
    for (let j = 0; j < 3; j++) p.r(dx + 4 + j * 3, H - 9, 1, 7, B[0]);
  } else if (b.role !== "barracks") {
    const x = b.door < b.w / 2 ? W - 16 : 8;
    p.r(x, 4, 8, 16, S[0]);
    p.r(x + 1, 6, 6, 13, S[2]);
    p.r(x + 1, 6, 2, 13, S[3]);
    p.r(x, 4, 8, 2, S[4]);
    p.r(x + 2, 4, 4, 1, C.ink);
  } else {
    for (let x = 0; x < W; x += 8) {
      p.r(x, top - 5, 5, 6, S[1]);
      p.r(x + 1, top - 4, 3, 4, S[3]);
    }
    p.r(W - 14, 0, 1, 14, B[1]);
    p.r(W - 13, 1, 9, 6, C.red[2]);
    p.r(W - 13, 5, 9, 2, C.red[1]);
    p.p(W - 5, 1, 0);
    p.p(W - 5, 6, 0);
  }
  if (["inn", "workshop", "clinic", "library", "warehouse"].includes(b.role)) {
    const x = b.door + 1 < b.w ? dx + 17 : dx - 13,
      y = wall + 1;
    p.r(x, y, 12, 1, B[0]);
    p.r(x + 1, y + 1, 10, 9, B[0]);
    p.r(x + 2, y + 2, 8, 7, b.role === "clinic" ? C.plaster[3] : B[4]);
    const Q = { a: B[0], b: C.lamp[1], c: C.green[1], d: C.slate[2] };
    p.art(
      x + 3,
      y + 3,
      {
        inn: ["bbb...", "bbbaa.", "bbba.a", "bbbaa.", "bbb..."],
        workshop: [".aaaa.", "..aa..", "..aa..", "..aa..", "..aa.."],
        clinic: ["...ccc", "..cccc", "c.ccc.", ".cc...", "..c..."],
        library: ["dd..dd", "dddddd", "d.dd.d", "dddddd", "dd..dd"],
        warehouse: ["aaaaaa", "a.aa.a", "aaaaaa", "a.aa.a", "aaaaaa"],
      }[b.role]!,
      Q,
    );
  }
};
export const propStamp = (t: Tiles, kind: string, w: number, h: number, v: number) => {
  const B = C.brown,
    S = C.stone;
  const tall = kind === "wall" || kind === "dock" ? 0 : 1;
  return {
    tall,
    cut: t.stamp(
      `${kind}-${w}x${h}-${v}`,
      w,
      h + tall,
      (_, y) => kind !== "dock" && kind !== "rubble" && y >= tall,
      (p) => {
        const W = w * T,
          H = (h + tall) * T;
        if (kind === "dock") {
          for (let y = 0; y < H; y++)
            for (let x = 1; x < W - 1; x++)
              p.p(
                x,
                y,
                y % 5 === 4 ? B[1] : hash(x >> 3, Math.floor(y / 5), v) > 0.5 ? B[4] : B[3],
              );
          for (let y = 2; y < H; y += 24)
            for (const x of [0, W - 4]) {
              p.r(x, y, 4, 7, B[1]);
              p.r(x, y, 4, 2, B[4]);
            }
          return;
        }
        if (kind === "well") {
          p.r(3, H - 6, 27, 5, C.shade);
          p.o(16, H - 11, 13, 9, S[0]);
          p.o(16, H - 12, 12, 8, S[2]);
          for (let k = 0; k < 8; k++) p.r(5 + k * 3, H - 8 + (k % 2), 2, 3, S[3]);
          p.o(16, H - 15, 9, 5, S[0]);
          p.o(16, H - 14, 8, 4, C.water[1]);
          p.r(12, H - 14, 5, 1, C.water[4]);
          p.r(4, H - 36, 3, 24, B[1]);
          p.r(25, H - 36, 3, 24, B[1]);
          p.r(15, H - 34, 1, 18, B[4]);
          for (let y = 0; y < 11; y++) {
            p.r(
              5 - Math.floor(y / 2),
              H - 47 + y,
              22 + (y >> 1) * 2,
              1,
              y % 4 === 3 ? C.red[0] : y < 3 ? C.red[3] : C.red[2],
            );
          }
          return;
        }
        if (kind === "stall") {
          for (const x of [2, W - 4]) p.r(x, H - 32, 2, 30, B[1]);
          p.r(1, H - 14, W - 2, 11, B[1]);
          p.r(1, H - 14, W - 2, 4, B[4]);
          for (let k = 0; k < 5; k++)
            p.o(
              5 + k * 5.4,
              H - 15,
              2.4,
              2,
              [C.red[2], C.gold[3], C.green[4], C.plum[3], C.red[3]][k],
            );
          for (let x = 0; x < W; x++)
            for (let y = 0; y < 13; y++)
              p.p(
                x,
                H - 42 + y,
                y > 10 && (x >> 2) % 2
                  ? 0
                  : (x >> 2) % 2
                    ? C.plaster[3]
                    : y > 9
                      ? C.red[1]
                      : C.red[2],
              );
          return;
        }
        if (kind === "tent") {
          for (let y = 0; y < 34; y++) {
            const q = Math.round((y / 34) * (W / 2 - 1));
            for (let x = -q; x < q; x++) p.p(W / 2 + x, H - 36 + y, x < 0 ? C.gold[3] : C.gold[1]);
          }
          p.r(W / 2 - 3, H - 16, 6, 14, C.ink);
          return;
        }
        if (kind === "firepit") {
          p.o(8, H - 5, 7, 4, S[0]);
          p.o(8, H - 6, 5, 3, C.ink);
          p.o(8, H - 9, 3, 5, C.lamp[0]);
          p.o(8, H - 7, 2, 3, C.lamp[2]);
          return;
        }
        if (kind === "statue") {
          p.r(4, H - 12, W - 8, 11, S[1]);
          p.r(4, H - 12, W - 8, 3, S[4]);
          p.r(6, H - 8, W - 12, 5, S[2]);
          p.o(W / 2, H - 24, 6, 12, S[2]);
          p.o(W / 2 - 1, H - 25, 4, 10, S[3]);
          p.o(W / 2, H - 38, 4, 4, S[3]);
          p.p(W / 2 - 1, H - 39, S[5]);
          return;
        }
        if (kind === "rubble") {
          p.o(6, 11 + tall * T, 4, 3, S[1]);
          p.o(11, 8 + tall * T, 3, 2, S[2]);
          return;
        }
        // walls, gates and towers
        for (let y = tall ? 4 : 0; y < H; y++)
          for (let x = 0; x < W; x++) {
            const r = Math.floor(y / 5),
              j = (x + (r % 2) * 5) % 10 === 0 || y % 5 === 0;
            p.p(x, y, j ? S[0] : hash(x >> 3, r, 4) > 0.6 ? S[3] : S[2]);
          }
        for (let x = 0; x < W; x += 8) p.r(x, tall ? 0 : 0, 4, 4, S[3]);
        if (kind === "gate") {
          p.r(W / 2 - 8, H - 26, 16, 26, C.ink);
          p.o(W / 2, H - 26, 8, 6, C.ink);
        }
      },
    ),
  };
};
export const lampStamp = (t: Tiles) =>
  t.stamp(
    "lamp",
    1,
    2,
    (_, y) => y === 1,
    (p) => {
      p.r(4, 29, 9, 2, C.shade);
      p.r(7, 10, 2, 20, C.brown[0]);
      p.r(6, 28, 4, 2, C.stone[1]);
      p.r(4, 2, 8, 10, C.ink);
      p.r(5, 3, 6, 8, C.lamp[1]);
      p.r(6, 4, 3, 5, C.lamp[3]);
      p.r(3, 1, 10, 2, C.stone[1]);
      p.r(6, 0, 4, 1, C.stone[2]);
    },
  );
export const signStamp = (t: Tiles) =>
  t.stamp(
    "sign",
    1,
    2,
    (_, y) => y === 1,
    (p) => {
      p.r(3, 29, 10, 2, C.shade);
      p.r(7, 20, 3, 10, C.brown[1]);
      p.r(1, 12, 14, 10, C.brown[0]);
      p.r(2, 13, 12, 8, C.brown[4]);
      p.r(3, 15, 9, 1, C.brown[1]);
      p.r(3, 18, 6, 1, C.brown[1]);
    },
  );
export const cropTile = (t: Tiles, v: number) =>
  t.get(`crop-${v}`, false, (p) => {
    p.r(0, 0, T, T, C.brown[2]);
    for (let k = 0; k < 4; k++) {
      p.r(0, k * 4 + 3, T, 1, C.brown[1]);
      for (let x = 1; x < T; x += 4) {
        p.r(x, k * 4, 2, 2, v ? C.gold[3] : C.green[3]);
        p.p(x, k * 4 - 1, v ? C.gold[4] : C.green[4]);
      }
    }
  });

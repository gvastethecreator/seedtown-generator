import type { CityBuilding, RegionPopulation } from "./engine";
import { reach, solidAt, STEP, type Cell, type Place } from "./place";
import { hash } from "./pix";
import type { Terrain } from "./terrain";
import {
  bushTile,
  cropTile,
  lampStamp,
  propStamp,
  signStamp,
  treeStamp,
  type Plant,
  type Tiles,
} from "./tiles";

export function decorate(
  tiles: Tiles,
  ground: Terrain,
  best: RegionPopulation,
  buildings: CityBuilding[],
  number: number,
) {
  const site = best.city!;
  const {
    place,
    towns,
    inside,
    at,
    put,
    free,
    W,
    H,
    built,
    taken,
    path,
    water,
    rock,
    wood,
    land,
    isRock,
    top,
  } = ground;
  for (const q of site.props) {
    if (q.kind === "tree") continue;
    let ok = true;
    for (let y = q.y; y < q.y + q.h; y++)
      for (let x = q.x; x < q.x + q.w; x++)
        if (!inside(x, y) || built[y * W + x] || path[y * W + x]) ok = false;
    if (!ok) continue;
    const { cut, tall } = propStamp(tiles, q.kind, q.w, q.h, q.variant);
    if (q.kind === "dock") {
      cut.forEach((n, k) => put(place.ground, q.x + (k % q.w), q.y + Math.floor(k / q.w), n));
      for (let y = q.y; y < q.y + q.h; y++)
        for (let x = q.x; x < q.x + q.w; x++) taken[y * W + x] = 1;
      continue;
    }
    cut.forEach((n, k) => {
      const y = q.y - tall + Math.floor(k / q.w);
      put(y < q.y ? place.above : place.base, q.x + (k % q.w), y, n);
    });
  }
  for (const r of site.reservations)
    if (r.kind === "cropfield")
      for (let y = r.y; y < r.y + r.h; y++)
        for (let x = r.x; x < r.x + r.w; x++)
          if (free(x, y)) {
            put(place.ground, x, y, cropTile(tiles, (r.x + r.y) & 1));
            taken[y * W + x] = 1;
          }
  for (const s of best.instances)
    if (s.kind === "stone") {
      const x = Math.floor(s.x),
        y = Math.floor(s.y);
      if (free(x, y)) put(place.base, x, y, bushTile(tiles, "rock", x & 3));
    }
  // Lamps along the lanes, a sign per town, trees, reeds
  const lamp = (x: number, y: number) => {
    if (!free(x, y) || !inside(x, y - 1) || built[(y - 1) * W + x]) return false;
    const c = lampStamp(tiles);
    put(place.above, x, y - 1, c[0]);
    put(place.base, x, y, c[1]);
    taken[y * W + x] = 1;
    place.lights.push({ x, y: y - 1, r: 5 });
    return true;
  };
  for (const b of buildings) {
    const x = b.door.x,
      y = b.door.y + 2;
    for (const [dx, dy] of [
      [2, 0],
      [-2, 0],
      [2, 1],
      [-2, 1],
    ])
      if (
        !place.lights.some((l) => l.r === 5 && Math.hypot(l.x - x - dx, l.y - y - dy) < 7) &&
        lamp(x + dx, y + dy)
      )
        break;
  }
  for (const t of towns) {
    const spots: Cell[] = [];
    for (let y = -14; y < 15; y++)
      for (let x = -14; x < 15; x++)
        if (
          free(t.x + x, t.y + y) &&
          path[at(t.x + x, t.y + y - 1)] === 0 &&
          path[at(t.x + x + 1, t.y + y)] === 1
        )
          spots.push({ x: t.x + x, y: t.y + y });
    const s = spots.sort(
      (a, b) => Math.hypot(a.x - t.x, a.y - t.y) - Math.hypot(b.x - t.x, b.y - t.y),
    )[0];
    if (!s) continue;
    const c = signStamp(tiles);
    put(place.above, s.x, s.y - 1, c[0]);
    put(place.base, s.x, s.y, c[1]);
    taken[s.y * W + s.x] = 1;
    place.signs.push({ ...s, text: t.name });
  }
  const accent: Plant = number % 3 === 0 ? "pink" : "gold";
  for (let y = 2; y < H; y += 1)
    for (let x = (y >> 1) & 1; x < W - 1; x += 2) {
      const i = y * W + x,
        k = hash(x, y, 11),
        h = rock[i] && top(x, y) && top(x + 1, y);
      if (
        y % 2 ||
        (!h && !(free(x, y) && free(x + 1, y))) ||
        (h && (place.base[i] || place.base[i + 1]))
      )
        continue;
      if (
        k >
        (h
          ? 0.2
          : wood[i] *
            (buildings.some((b) => Math.abs(b.x + 2 - x) < 6 && Math.abs(b.y + 2 - y) < 6)
              ? 0.5
              : 1))
      )
        continue;
      if (
        [1, 2].some((r) =>
          [0, 1].some(
            (c) =>
              built[at(x + c, y - r)] ||
              place.above[at(x + c, y - r)] ||
              (place.base[at(x + c, y - r)] &&
                !tiles.list[place.base[at(x + c, y - r)] - 1].name.startsWith("tree")) ||
              path[at(x + c, y - r)] === 2 ||
              (h ? !isRock(x + c, y - r) : false),
          ),
        )
      )
        continue;
      const cold = land[i] === "snow",
        q = hash(x, y, 12),
        kind: Plant = cold
          ? "snowpine"
          : land[i] === "sand"
            ? "palm"
            : h || q < 0.3
              ? "pine"
              : q > 0.94
                ? accent
                : "oak";
      treeStamp(tiles, kind, Math.floor(hash(x, y, 13) * 3)).forEach((n, c) => {
        const yy = y - 2 + Math.floor(c / 2);
        put(yy === y ? place.base : place.above, x + (c % 2), yy, n);
      });
    }
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x,
        k = hash(x, y, 21);
      if (free(x, y) && !place.above[i]) {
        const shore = STEP.some(([a, b]) => water[at(x + a, y + b)]);
        if (shore && land[i] !== "sand" && k < 0.16)
          put(place.base, x, y, bushTile(tiles, "reed", Math.floor(k * 60) % 3));
        else if (wood[i] > 0.5 ? k < 0.14 : k < 0.025)
          put(
            place.base,
            x,
            y,
            bushTile(
              tiles,
              land[i] === "sand" || land[i] === "snow"
                ? "rock"
                : (k * 1000) % 3 < 1
                  ? "berry"
                  : wood[i] > 0.5
                    ? "fern"
                    : "leaf",
              Math.floor(k * 900) % 3,
            ),
          );
      }
    }

  clearLanes(tiles, place);
}

function clearLanes(tiles: Tiles, place: Place) {
  const { w: W, h: H } = place;
  const plants = (x: number, y: number) => {
    const n = place.base[y * W + x];
    return n > 0 && /^(tree|small)/.test(tiles.list[n - 1].name);
  };
  const seen = reach(W, H, place.start, (x, y) => solidAt(tiles, place, x, y));
  if (place.doors.some((d) => seen[d.y * W + d.x] < 0)) {
    const loose = reach(W, H, place.start, (x, y) => solidAt(tiles, place, x, y) && !plants(x, y));
    for (const d of place.doors)
      if (seen[d.y * W + d.x] < 0)
        for (let i = d.y * W + d.x; loose[i] >= 0 && loose[i] !== i; i = loose[i])
          if (plants(i % W, Math.floor(i / W))) {
            // Remove both halves of the trunk and its canopy together.
            const name = tiles.list[place.base[i] - 1].name;
            if (name.startsWith("tree-")) {
              const left = i - (name.endsWith("/1,2") ? 1 : 0);
              for (const j of [left, left + 1]) {
                place.base[j] = 0;
                place.above[j - W] = place.above[j - W * 2] = 0;
              }
            } else place.base[i] = 0;
          }
  }
}

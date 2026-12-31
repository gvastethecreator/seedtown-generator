import { COMPOSER_LABELS, type AtlasFields, type RegionPopulation } from "./engine";
import { emptyPlace, type Town } from "./place";
import { hash } from "./pix";
import {
  bridgeTile,
  faceTile,
  highTile,
  landTile,
  maskOf,
  pathTile,
  waterTile,
  type Land,
  type Tiles,
} from "./tiles";

export function terrain(atlas: AtlasFields, g: RegionPopulation["grid"]) {
  const { width: W, height: H, originX: bx, originY: by } = g,
    place = emptyPlace("world", "", W, H);
  const sample = (x: number, y: number) =>
    Math.min(
      atlas.height - 1,
      Math.floor((by + (y + 0.5) / g.samplesPerCell) * atlas.samplesPerCell),
    ) *
      atlas.width +
    Math.min(
      atlas.width - 1,
      Math.floor((bx + (x + 0.5) / g.samplesPerCell) * atlas.samplesPerCell),
    );
  const towns: Town[] = atlas.towns
    .map((t) => ({
      name: t.name,
      type: t.type,
      population: t.population,
      x: Math.round((t.x / atlas.samplesPerCell - bx) * g.samplesPerCell),
      y: Math.round((t.y / atlas.samplesPerCell - by) * g.samplesPerCell),
    }))
    .filter((t) => t.x >= 0 && t.y >= 0 && t.x < W && t.y < H);
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H,
    cl = (v: number, n: number) => Math.max(0, Math.min(n - 1, v));
  const at = (x: number, y: number) => cl(y, H) * W + cl(x, W);

  // Sample the atlas at cell centers.
  const water = new Uint8Array(W * H),
    rock = new Uint8Array(W * H),
    path = new Uint8Array(W * H),
    land: Land[] = Array(W * H),
    wood = new Float32Array(W * H),
    taken = new Uint8Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x,
        s = sample(x, y),
        label = COMPOSER_LABELS[atlas.biomeLabel[s]];
      water[i] = +(g.blocked[i] === 1);
      rock[i] = +(g.blocked[i] === 2);
      path[i] = +(!water[i] && atlas.pathField[s] > 0.5);
      if (!water[i] && !rock[i] && atlas.liquidField[s] > 0.42)
        path[i] = path[i] || atlas.pathField[s] > 0.3 ? 2 : 0;
      wood[i] =
        label === "forest" || label === "jungle"
          ? 0.8
          : label === "swamp"
            ? 0.3
            : label === "sand" || label === "coast"
              ? 0.02
              : label === "snow"
                ? 0.16
                : 0.09;
      land[i] =
        label === "sand" || label === "coast"
          ? "sand"
          : label === "snow"
            ? "snow"
            : label === "swamp"
              ? "marsh"
              : "grass";
    }
  for (let y = 1; y < H; y++)
    for (let x = 1; x < W; x++) {
      // no road hangs by a corner
      const i = y * W + x;
      if (path[i] === 1 && path[i - W - 1] === 1 && !path[i - 1] && !path[i - W] && !water[i - 1])
        path[i - 1] = 1;
      if (path[i - 1] === 1 && path[i - W] === 1 && !path[i] && !path[i - W - 1] && !water[i])
        path[i] = 1;
    }

  const built = new Uint8Array(W * H);
  const isRock = (x: number, y: number) => rock[at(x, y)] === 1,
    top = (x: number, y: number) => isRock(x, y) && isRock(x, y + 1) && isRock(x, y + 2);

  const put = (layer: Int32Array, x: number, y: number, n: number) => {
    if (inside(x, y) && n) layer[y * W + x] = n;
  };

  const free = (x: number, y: number) =>
    inside(x, y) &&
    !water[y * W + x] &&
    !rock[y * W + x] &&
    !taken[y * W + x] &&
    !place.base[y * W + x] &&
    !place.above[y * W + x];

  return {
    W,
    H,
    inside,
    at,
    water,
    rock,
    path,
    wood,
    land,
    taken,
    built,
    isRock,
    top,
    put,
    free,
    place,
    towns,
  };
}
export type Terrain = ReturnType<typeof terrain>;

export function paintGround(tiles: Tiles, ground: Terrain) {
  const { W, H, at, water, rock, path, wood, land, built, isRock, top, put, place } = ground;
  const nearLand = (x: number, y: number): Land | undefined => {
    for (let r = 1; r < 3; r++)
      for (const [dx, dy] of [
        [0, 1],
        [0, -1],
        [1, 0],
        [-1, 0],
        [1, 1],
        [-1, -1],
        [1, -1],
        [-1, 1],
      ])
        if (!water[at(x + dx * r, y + dy * r)]) return land[at(x + dx * r, y + dy * r)];
    return undefined;
  };
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x,
        h = hash(x, y, 2),
        v = h < 0.35 ? 0 : 1 + Math.floor(((h - 0.35) / 0.65) * 11);
      const kind: Land = wood[i] > 0.5 && land[i] === "grass" ? "wood" : land[i];
      if (water[i]) {
        const shore = nearLand(x, y);
        // Away from land, trace the edge of the underwater shelf instead.
        const m = shore
          ? maskOf((dx, dy) => water[at(x + dx, y + dy)] === 1 || path[at(x + dx, y + dy)] === 2)
          : maskOf((dx, dy) => !nearLand(x + dx, y + dy));
        put(place.ground, x, y, waterTile(tiles, m, shore, m === 255 ? Math.floor(h * 14) : 0));
      } else if (rock[i]) {
        const cap: Land = land[i] === "snow" ? "peak" : "high",
          kid = top(x, y) ? 2 : isRock(x, y + 1) ? 0 : 1;
        if (kid === 2)
          put(
            place.ground,
            x,
            y,
            highTile(
              tiles,
              maskOf((dx, dy) => top(x + dx, y + dy)),
              cap,
              v > 10 ? 3 : v,
            ),
          );
        else {
          const foot = at(x, y + (kid === 0 ? 2 : 1));
          put(
            place.ground,
            x,
            y,
            faceTile(
              tiles,
              kid as 0 | 1,
              !isRock(x - 1, y),
              !isRock(x + 1, y),
              cap,
              water[foot] ? "water" : land[foot],
              x % 3,
            ),
          );
        }
      } else if (path[i] === 2) {
        const across =
          water[at(x, y - 1)] + water[at(x, y + 1)] >= water[at(x - 1, y)] + water[at(x + 1, y)] ||
          (path[at(x - 1, y)] > 0 &&
            path[at(x + 1, y)] > 0 &&
            !water[at(x - 1, y)] &&
            !water[at(x + 1, y)]);
        put(
          place.ground,
          x,
          y,
          across
            ? bridgeTile(tiles, true, water[at(x, y - 1)] === 1, water[at(x, y + 1)] === 1)
            : bridgeTile(tiles, false, water[at(x - 1, y)] === 1, water[at(x + 1, y)] === 1),
        );
      } else if (path[i]) {
        const m = maskOf(
          (dx, dy) =>
            path[at(x + dx, y + dy)] > 0 || (built[at(x + dx, y + dy)] === 1 && dy < 0 && dx === 0),
        );
        put(place.ground, x, y, pathTile(tiles, m, kind, Math.floor(h * 6), path[i] === 3));
      } else {
        const kindAt = (a: number, c: number): Land => {
            const j = at(a, c);
            return water[j] || rock[j] || path[j]
              ? kind
              : wood[j] > 0.5 && land[j] === "grass"
                ? "wood"
                : land[j];
          },
          rank = (l: Land) => ["sand", "grass", "wood", "marsh", "snow"].indexOf(l);
        let over: Land | undefined;
        for (let c = -1; c < 2; c++)
          for (let a = -1; a < 2; a++) {
            const o = kindAt(x + a, y + c);
            if (rank(o) > rank(over ?? kind)) over = o;
          }
        put(
          place.ground,
          x,
          y,
          over
            ? landTile(
                tiles,
                kind,
                v % 3,
                over,
                maskOf((dx, dy) => kindAt(x + dx, y + dy) !== over),
              )
            : landTile(tiles, kind, v),
        );
      }
    }
}

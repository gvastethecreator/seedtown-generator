import {
  atlasStacks,
  buildAtlasPlan,
  deriveRegionPopulation,
  MAP_TEMPLATES,
  resolveAtlas,
  type RegionPopulation,
} from "./engine";
import { layOutHouses, paintHouses } from "./houses";
import { COLUMNS, indexOf, inside, solidAt, STEP, walkable, type Place, type World } from "./place";
import { decorate } from "./plants";
import { Pix } from "./pix";
import { C } from "./palette";
import { paintGround, terrain } from "./terrain";
import { roofFor, Tiles } from "./tiles";

const lands = MAP_TEMPLATES.filter((m) => m.id !== "shattered-archipelago");
export class NoTown extends Error {}

export function makeWorld(input: string): World {
  if (!/^\d{1,6}$/.test(input)) throw new NoTown("Invalid number");
  const number = Number(input),
    seed = "seed-" + number,
    template = lands[number % lands.length];
  const plan = buildAtlasPlan({ ...template.atlasPlan, extentCells: 8 }),
    atlas = resolveAtlas(seed, plan),
    stacks = atlasStacks(seed, plan, template.cityKind);
  let best: RegionPopulation | undefined;
  for (const oy of [0, 4])
    for (const ox of [0, 4]) {
      const p = deriveRegionPopulation(stacks({ x: ox, y: oy }), 128);
      if ((p.city?.buildings.length ?? 0) > (best?.city?.buildings.length ?? 0)) {
        best = p;
      }
    }

  if (!best?.city) throw new NoTown("No buildings");
  const ground = terrain(atlas, best.grid);
  if (!ground.towns.length) throw new NoTown("No towns");
  const tiles = new Tiles();
  const buildings = layOutHouses(ground, best.city);
  paintGround(tiles, ground);
  const places = paintHouses(tiles, ground, best.city, buildings);
  decorate(tiles, ground, best, buildings, number);
  validate(tiles, places);
  return {
    seed: String(number),
    name: ground.place.title,
    towns: ground.towns,
    places,
    tiles: {
      list: tiles.list.map(({ name, solid }) => ({ name, solid })),
      sheet: tiles.sheet(COLUMNS),
    },
    map: mapPixels(tiles, ground.place, ground.path, buildings),
  };
}

// A landing has to be reachable without crossing a different door.
// Check every floor, including the return from each staircase.
function validate(tiles: Tiles, places: Place[]) {
  const floors = new Map(places.map((p) => [p.id, walkable(tiles, p, p.start)]));
  const destinations = new Set<string>();
  for (const p of places) {
    const floor = floors.get(p.id)!;
    if (!inside(p, p.start) || solidAt(tiles, p, p.start.x, p.start.y))
      throw new NoTown("Blocked start in " + p.id);
    for (const d of p.doors) {
      const target = places.find((q) => q.id === d.to);
      if (!target || !inside(target, d.at) || floors.get(d.to)![indexOf(target, d.at)] < 0)
        throw new NoTown("Unreachable landing in " + d.to);
      if (
        solidAt(tiles, p, d.x, d.y) ||
        !STEP.some(([dx, dy]) => {
          const c = { x: d.x + dx, y: d.y + dy };
          return inside(p, c) && floor[indexOf(p, c)] >= 0;
        })
      )
        throw new NoTown("Unreachable door " + d.id + " in " + p.id);
      destinations.add(d.to);
    }
  }
  if (destinations.size !== places.length) throw new NoTown("Disconnected floor");
}

// One pixel per cell, using the uppermost tile with enough visible paint.
function mapPixels(
  tiles: Tiles,
  w: Place,
  path: Uint8Array,
  buildings: ReturnType<typeof layOutHouses>,
) {
  const map = new Pix(w.w, w.h);
  const ave = tiles.list.map((t) => {
    let r = 0,
      gg = 0,
      b = 0,
      n = 0;
    for (const v of t.pix.d)
      if (v >>> 24) {
        r += v & 255;
        gg += (v >> 8) & 255;
        b += (v >> 16) & 255;
        n++;
      }
    return n > 90 ? [r / n, gg / n, b / n] : null;
  });
  const bytes = new Uint8ClampedArray(map.d.buffer);
  for (let i = 0; i < w.w * w.h; i++) {
    // A one-cell road loses its edges when the whole tile is averaged.
    if (path[i] && !w.above[i] && !w.base[i]) {
      map.d[i] = path[i] === 3 ? C.brown[4] : C.sand[2];
      continue;
    }
    const v = (w.above[i] && ave[w.above[i] - 1]) ||
      (w.base[i] && ave[w.base[i] - 1]) ||
      (w.ground[i] && ave[w.ground[i] - 1]) || [15, 13, 23];
    bytes.set([...v, 255], i * 4);
  }

  // Keep roofs readable at one pixel per tile without hiding the connecting roads.
  for (const b of buildings) {
    const roof = roofFor(b.role, b.variant);
    map.r(b.x, b.y, b.w, b.h, roof[1]);
    map.r(b.x, b.y, b.w - 1, 1, roof[4]);
    map.r(b.x, b.y + 1, b.w - 1, b.h - 2, roof[2]);
    map.r(b.x, b.y + b.h - 1, b.w, 1, C.brown[0]);
    map.p(b.door.x, b.door.y, C.lamp[2]);
  }
  return map;
}

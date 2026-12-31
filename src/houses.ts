import { levelsForBuilding, makePlannedLevel, type CityBuilding, type CitySite } from "./engine";
import { walkable, STEP } from "./place";
import { hash } from "./pix";
import { paintRoom, paintStairs } from "./rooms";
import type { Terrain } from "./terrain";
import { houseStamp, type Tiles } from "./tiles";
const ROLE: Record<string, string> = {
  house: "House",
  inn: "Inn",
  workshop: "Workshop",
  warehouse: "Warehouse",
  chapel: "Chapel",
  library: "Library",
  clinic: "Infirmary",
  barracks: "Barracks",
};
const FLOOR: Record<string, string> = {
  ground: "",
  upper: "upstairs",
  basement: "cellar",
  cave: "cave",
};

export function layOutHouses(ground: Terrain, site: CitySite) {
  const { W, H, inside, water, rock, path, taken, built } = ground;
  // Buildings, with the door to the south so that it can be seen
  const buildings: CityBuilding[] = site.buildings.map((b) => ({ ...b }));
  for (const b of buildings)
    for (let y = b.y - 1; y < b.y + b.h + 2; y++)
      for (let x = b.x - 1; x <= b.x + b.w; x++)
        if (inside(x, y)) {
          const i = y * W + x;
          taken[i] = 1;
          if (y >= b.y && y < b.y + b.h && x >= b.x && x < b.x + b.w) {
            water[i] = rock[i] = path[i] = 0;
          }
        }
  for (const b of buildings)
    for (let y = b.y; y < b.y + b.h; y++)
      for (let x = b.x; x < b.x + b.w; x++) built[y * W + x] = 1;
  for (const b of buildings) {
    const wish = b.door.side === "S" ? b.door.x : b.x + (b.w >> 1),
      row = b.y + b.h;
    const open = (x: number) => inside(x, row) && !built[row * W + x];
    const xs = Array.from({ length: b.w }, (_, k) => b.x + k).sort(
      (p, q) => Math.abs(p - wish) - Math.abs(q - wish),
    );
    b.door = {
      side: "S",
      x: xs.find((x) => open(x) && !water[row * W + x]) ?? xs.find(open) ?? wish,
      y: b.y + b.h - 1,
    };
    if (inside(b.door.x, row)) {
      const i = row * W + b.door.x;
      water[i] = 0;
      rock[i] = 0;
    }
  }
  // A lane from every door to the nearest road

  for (const b of buildings) {
    const from = { x: b.door.x, y: b.door.y + 1 },
      start = from.y * W + from.x;
    if (!inside(from.x, from.y)) continue;
    const cost = new Float32Array(W * H).fill(Infinity),
      back = new Int32Array(W * H).fill(-1),
      queue: number[] = [start];
    cost[start] = 0;
    let goal = -1;
    for (let guard = 0; queue.length && guard < 9000; guard++) {
      let k = 0;
      for (let q = 1; q < queue.length; q++) if (cost[queue[q]] < cost[queue[k]]) k = q;
      const i = queue.splice(k, 1)[0];
      if (path[i] === 1 || path[i] === 2) {
        goal = i;
        break;
      }
      const x = i % W,
        y = Math.floor(i / W);
      for (const [dx, dy] of STEP) {
        const a = x + dx,
          c = y + dy,
          j = c * W + a;
        if (!inside(a, c) || built[j]) continue;
        const next = cost[i] + 1 + (water[j] ? 14 : 0) + (rock[j] ? 9 : 0) + hash(a, c, 5) * 0.6;
        if (next < cost[j] && next < 90) {
          cost[j] = next;
          back[j] = i;
          queue.push(j);
        }
      }
    }
    for (let i = goal < 0 ? start : goal; i >= 0; i = back[i]) {
      if (water[i] || rock[i]) {
        path[i] = water[i] ? 2 : 3;
        water[i] = rock[i] = 0;
      } else if (!path[i]) path[i] = 3;
      taken[i] = 1;
    }
  }
  for (let i = 0; i < W * H; i++)
    if (path[i] || built[i]) {
      rock[i] = 0;
      taken[i] = 1;
    }

  return buildings;
}

export function paintHouses(
  tiles: Tiles,
  ground: Terrain,
  site: CitySite,
  buildings: CityBuilding[],
) {
  const { place, towns, put } = ground;
  const owner = (b: { x: number; y: number }) =>
    towns.reduce(
      (p, q) => (Math.hypot(q.x - b.x, q.y - b.y) < Math.hypot(p.x - b.x, p.y - b.y) ? q : p),
      towns[0],
    );
  const count: Record<string, number> = {},
    places = [place];
  buildings.forEach((b, n) => {
    const door = b.door.x - b.x,
      cut = houseStamp(tiles, { role: b.role, w: b.w, h: b.h, door, variant: b.variant });
    cut.forEach((tile, k) => {
      const x = b.x + (k % b.w),
        y = b.y - 1 + Math.floor(k / b.w);
      put(y < b.y ? place.above : place.base, x, y, tile);
    });
    place.lights.push({ x: b.door.x, y: b.door.y, r: 3.2 });
    if (!["chapel", "barracks"].includes(b.role))
      place.smoke.push({ x: b.x + (door < b.w / 2 ? b.w - 0.75 : 0.75), y: b.y - 0.75 });
    const town = owner(b),
      base = `${town.name.toLowerCase().replace(/\W+/g, "-")}-${b.role}`,
      id = `${base}-${(count[base] = (count[base] ?? 0) + 1)}`,
      title = `${ROLE[b.role] ?? b.role}, ${town.name}`;
    const levels = levelsForBuilding(b, site.floorPlans);
    levels.forEach((level) => {
      const doc = makePlannedLevel(b, site.seed, level),
        room = paintRoom(
          tiles,
          doc,
          level === "ground" ? id : `${id}-${FLOOR[level]}`,
          level === "ground" ? title : `${title} (${FLOOR[level]})`,
          b.role,
          n,
        );
      const outs = doc.portals;
      if (level === "ground") {
        outs.forEach((q, k) =>
          room.doors.push({
            id: k ? `out-${k}` : "out",
            x: q.x,
            y: q.y,
            to: "world",
            at: { x: b.door.x, y: b.door.y + 1 },
            label: town.name,
          }),
        );
        room.start = { x: outs[0].x, y: outs[0].y - 1 };
        place.doors.push({
          id,
          x: b.door.x,
          y: b.door.y,
          to: id,
          at: room.start,
          label: title,
          house: { x: b.x, y: b.y - 1, w: b.w, h: b.h + 1 },
        });
        const stairs = doc.tiles.flatMap((v, i) =>
            v === 4 ? [{ x: i % doc.w, y: Math.floor(i / doc.w) }] : [],
          ),
          destination = levels[1];
        if (destination && stairs.length) {
          const rising = destination === "upper";
          paintStairs(tiles, room, stairs, rising);
          stairs.forEach((s, k) =>
            room.doors.push({
              id: `stairs-${k}`,
              ...s,
              to: `${id}-${FLOOR[destination]}`,
              at: { x: 0, y: 0 },
              label: rising ? "Upstairs" : destination === "basement" ? "Cellar" : "Cave",
            }),
          );
        }
      } else {
        room.start = { x: outs[0].x, y: outs[0].y - 2 };
        const below = places.find((p) => p.id === id)!,
          foot = below.doors.find((d) => d.id === "stairs-0");
        if (foot) {
          paintStairs(tiles, room, outs, level !== "upper");
          const floor = walkable(tiles, below, below.start);
          const spot =
            below.doors
              .filter((d) => d.id.startsWith("stairs"))
              .flatMap((d) => STEP.map(([dx, dy]) => ({ x: d.x + dx, y: d.y + dy })))
              .find((c) => floor[c.y * below.w + c.x] >= 0) ?? below.start;
          outs.forEach((q, k) =>
            room.doors.push({
              id: `down-${k}`,
              x: q.x,
              y: q.y,
              to: id,
              at: spot,
              label: "Ground floor",
            }),
          );
          below.doors.forEach((d) => {
            if (d.id.startsWith("stairs")) d.at = room.start;
          });
        }
      }
      places.push(room);
    });
  });

  const main = towns
    .slice()
    .sort(
      (a, b) =>
        buildings.filter((q) => owner(q) === b).length -
        buildings.filter((q) => owner(q) === a).length,
    )[0];
  const home = buildings
    .filter((b) => owner(b) === main)
    .sort((a, b) => +(b.role === "inn") - +(a.role === "inn") || a.y - b.y)[0];
  place.start = { x: home.door.x, y: home.door.y + 1 };

  place.title = main.name;
  return places;
}

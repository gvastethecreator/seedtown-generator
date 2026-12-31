import { destination } from "./text";
import { chimney, ripple, scuff } from "./effects";
import { heroSheet } from "./hero";
import { hash, type Pixels } from "./pix";
import { T, COLUMNS, solidAt, type Place, type World } from "./place";
import type { Walk } from "./walk";

const canvasOf = (p: Pixels) => {
  const c = document.createElement("canvas");
  c.width = p.w;
  c.height = p.h;
  c.getContext("2d")!.putImageData(
    new ImageData(new Uint8ClampedArray(p.d.buffer), p.w, p.h),
    0,
    0,
  );
  return c;
};
const blank = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};

interface Drawn {
  p: Place;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  below: HTMLCanvasElement;
  above: HTMLCanvasElement;
  bones: HTMLCanvasElement;
  water: { x: number; y: number; phase: number }[];
  tips: { x: number; y: number; phase: number; tile: number }[];
  labels: { x: number; y: number; title: string; file: string }[];
}
export function renderer(root: HTMLElement, screen: HTMLCanvasElement) {
  const pen = screen.getContext("2d")!,
    light = blank(1, 1),
    hero = canvasOf(heroSheet());
  const tagsBox = root.querySelector<HTMLElement>(".tags")!,
    mapLabels = root.querySelector(".towns")!,
    marker = root.querySelector<HTMLElement>(".chart i")!,
    mini = root.querySelector<HTMLCanvasElement>(".map canvas")!,
    box = root.querySelector<HTMLElement>(".say")!;
  let Z = 3,
    VW = 1,
    VH = 1,
    world: World,
    sheet: HTMLCanvasElement,
    cache: Drawn | undefined;
  const glow = blank(128, 128);
  {
    const g = glow.getContext("2d")!,
      im = g.createImageData(128, 128);
    for (let y = 0; y < 128; y++)
      for (let x = 0; x < 128; x++) {
        const d = Math.hypot(x - 63.5, y - 63.5) / 64,
          s = Math.max(0, 1 - d) ** 1.35,
          q = Math.floor(s * 9 + ((x ^ y) & 1) * 0.5) / 9,
          i = (y * 128 + x) * 4;
        im.data.set([255, 205, 128, d < 1 ? q * 235 : 0], i);
      }
    g.putImageData(im, 0, 0);
  }

  // Cache the visible part of the map and a margin for scrolling.
  function draw(p: Place, cx: number, cy: number) {
    const right = Math.min(Math.ceil((cx + VW) / T), p.w);
    const bottom = Math.min(Math.ceil((cy + VH) / T), p.h);
    const left = Math.max(0, Math.floor(cx / T)),
      top = Math.max(0, Math.floor(cy / T));
    if (
      cache &&
      cache.p === p &&
      left >= cache.x0 &&
      top >= cache.y0 &&
      right <= cache.x1 &&
      bottom <= cache.y1
    )
      return cache;
    const x0 = Math.max(0, left - 12),
      y0 = Math.max(0, top - 12),
      x1 = Math.min(p.w, right + 12),
      y1 = Math.min(p.h, bottom + 12);
    const below = blank((x1 - x0) * T, (y1 - y0) * T),
      above = blank((x1 - x0) * T, (y1 - y0) * T),
      bone = blank((x1 - x0) * T, (y1 - y0) * T),
      b = below.getContext("2d")!,
      a = above.getContext("2d")!,
      o = bone.getContext("2d")!;
    const put = (c: CanvasRenderingContext2D, n: number, x: number, y: number) =>
      n &&
      c.drawImage(
        sheet,
        ((n - 1) % COLUMNS) * T,
        Math.floor((n - 1) / COLUMNS) * T,
        T,
        T,
        x * T,
        y * T,
        T,
        T,
      );
    const water: Drawn["water"] = [],
      tips: Drawn["tips"] = [];
    o.fillStyle = "rgba(20,16,30,.8)";
    o.fillRect(0, 0, bone.width, bone.height);
    for (const c of [a, b, o]) c.translate(-x0 * T, -y0 * T);
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        const i = y * p.w + x;
        for (const l of [p.ground, p.detail, p.base]) put(b, l[i], x, y);
        const crown = p.above[i],
          name = world.tiles.list[crown - 1]?.name;
        if (name?.startsWith("tree-") && name.endsWith(",0")) {
          const root = name.endsWith("/0,0") ? x : x - 1;
          tips.push({
            x: x * T,
            y: y * T,
            phase: root * 0.47 + y * 0.24 + hash(root, y) * 0.4,
            tile: crown - 1,
          });
        } else put(a, crown, x, y);
        const ground = world.tiles.list[p.ground[i] - 1]?.name;
        if (ground?.startsWith("water-") && ground.includes("-255-") && hash(x, y, 40) < 0.19)
          water.push({
            x: x * T + 8,
            y: y * T + 6 + Math.floor(hash(x, y, 44) * 5),
            phase: hash(x, y, 41) * 2,
          });
        if (!p.ground[i]) continue;
        if (solidAt(world.tiles, p, x, y)) {
          o.fillStyle = "rgba(240,106,74,.26)";
          o.fillRect(x * T, y * T, T, T);
          o.fillStyle = "rgba(240,106,74,.5)";
          for (let k = 0; k < T; k += 4) o.fillRect(x * T + k, y * T + T - 1 - k, 2, 1);
          o.fillStyle = "#ff8d62";
          for (const [dx, dy, a0, b0, c, d] of [
            [0, -1, 0, 0, T, 1],
            [0, 1, 0, T - 1, T, 1],
            [-1, 0, 0, 0, 1, T],
            [1, 0, T - 1, 0, 1, T],
          ])
            if (!solidAt(world.tiles, p, x + dx, y + dy)) o.fillRect(x * T + a0, y * T + b0, c, d);
        } else {
          o.fillStyle = "rgba(255,255,255,.22)";
          o.fillRect(x * T + 7, y * T + 7, 2, 2);
        }
      }
    const labels: Drawn["labels"] = [];
    for (const d of p.doors) {
      // A staircase or wide exit can have several triggers for one destination.
      if (!labels.some((l) => l.file === d.to)) {
        const cells = p.doors.filter((c) => c.to === d.to);
        labels.push({
          x: cells.reduce((sum, c) => sum + c.x, 0) / cells.length,
          y: Math.min(...cells.map((c) => c.y)),
          title: d.label,
          file: d.to,
        });
      }
      o.fillStyle = "#ffd36b";
      o.fillRect(d.x * T, d.y * T, T, T);
      if (p.id !== "world" && d.to !== "world") {
        put(o, p.detail[d.y * p.w + d.x], d.x, d.y);
        continue;
      }
      o.fillStyle = "#1d1a2b";
      o.fillRect(d.x * T + 3, d.y * T + 3, 10, 10);
      o.fillStyle = "#ffd36b";
      o.fillRect(d.x * T + 6, d.y * T + 5, 4, 6);
    }
    // Cast shadows once into the terrain cache, never over the walker.
    b.fillStyle = "rgba(37,24,51,.25)";
    for (const { house } of p.doors) {
      if (!house) continue;
      const x = house.x * T,
        y = (house.y + house.h) * T;
      for (let j = 0; j < 6; j++) {
        b.fillRect(x + 3 + j, y + j, house.w * T - 3, 1);
        b.fillRect(x + house.w * T - 1 + j, y - 24 + j, 1, 24);
      }
    }
    cache = { p, x0, y0, x1, y1, below, above, bones: bone, labels, water, tips };
    return cache;
  }

  const size = () => {
    const w = root.clientWidth,
      h = root.clientHeight;
    if (!w || !h) return;
    Z = Math.max(2, Math.round(Math.min(h / 275, w / 190)));
    VW = Math.ceil(w / Z);
    VH = Math.ceil(h / Z);
    screen.width = VW;
    screen.height = VH;
    screen.style.width = VW * Z + "px";
    screen.style.height = VH * Z + "px";
    light.width = VW;
    light.height = VH;
  };
  const camera = ({ px, py, place }: Walk): [number, number] => {
    const f = (v: number, view: number, room: number) =>
      room < view
        ? Math.round((room - view) / 2)
        : Math.round(Math.max(0, Math.min(room - view, v - view / 2)));
    return [f(px, VW, place.w * T), f(py - 6, VH, place.h * T)];
  };

  let lastStep = 0;
  const tracks: { x: number; y: number; start: number; west: boolean }[] = [];
  function load(w: World) {
    tracks.length = lastStep = 0;
    world = w;
    cache = undefined;
    sheet = canvasOf(w.tiles.sheet);
    mini.width = w.map.w;
    mini.height = w.map.h;
    mini
      .getContext("2d")!
      .putImageData(new ImageData(new Uint8ClampedArray(w.map.d.buffer), w.map.w, w.map.h), 0, 0);
    const region = world.places[0];
    mapLabels.replaceChildren(
      ...world.towns.map((t) => {
        const e = document.createElement("span");
        e.textContent = t.name;
        e.style.setProperty("--x", (t.x / region.w) * 100 + "cqw");
        e.style.setProperty("--y", (t.y / region.h) * 100 + "cqh");
        if (t.y < region.h * 0.16) e.classList.add("south");
        return e;
      }),
    );
  }
  const dot = ({ place, px, py }: Walk) => {
    const w = world.places[0],
      door =
        place === w
          ? undefined
          : w.doors.find((d) => place.id === d.id || place.id.startsWith(d.id + "-")),
      x = place.id === "world" ? px / T : (door?.x ?? 0),
      y = place.id === "world" ? py / T : (door?.y ?? 0);
    marker.style.left = (x / w.w) * 100 + "%";
    marker.style.top = (y / w.h) * 100 + "%";
  };

  function cellAt(walk: Walk, x: number, y: number) {
    const r = screen.getBoundingClientRect(),
      [cx, cy] = camera(walk);
    return {
      x: Math.floor(((x - r.left) / Z + cx) / T),
      y: Math.floor(((y - r.top) / Z + cy) / T),
    };
  }
  const disc = (c: CanvasRenderingContext2D, x: number, y: number, r: number) => {
    c.beginPath();
    for (let j = -Math.ceil(r); j <= r; j++) {
      const w = Math.sqrt(Math.max(0, r * r - j * j)) | 0;
      c.rect(x - w, y + j, w * 2, 1);
    }
  };

  function paint(
    walk: Walk,
    now: number,
    calm: boolean,
    iris: number,
    bones: number,
    mapOn: boolean,
  ) {
    const { place, px, py, moving, walked, face, flip } = walk;
    const [cx, cy] = camera(walk),
      D = draw(place, cx, cy),
      t = calm ? 0 : now / 1000,
      out = place.id === "world";
    pen.imageSmoothingEnabled = false;
    pen.fillStyle = out ? "#0f0d17" : "#1d1a2b";
    pen.fillRect(0, 0, VW, VH);
    pen.drawImage(D.below, D.x0 * T - cx, D.y0 * T - cy);
    const step = Math.floor(walked / 2);
    if (out && t) {
      for (const w of D.water)
        if (w.x >= cx - 8 && w.x < cx + VW + 8 && w.y >= cy - 6 && w.y < cy + VH + 6)
          ripple(pen, t + w.phase, w.x - cx, w.y - cy);
      if (moving && step !== lastStep) {
        const ground = place.ground[Math.floor(py / T) * place.w + Math.floor(px / T)];
        if (world.tiles.list[ground - 1]?.name.startsWith("path-"))
          tracks.push({
            x: Math.round(px),
            y: Math.round(py) + 5,
            start: t,
            west: face === 2 && flip,
          });
      }
      while (tracks.length && t - tracks[0].start >= 0.4) tracks.shift();
      for (const d of tracks) scuff(pen, t - d.start, d.x - cx, d.y - cy, d.west);
    } else tracks.length = 0;
    lastStep = step;
    const f = moving ? Math.floor(walked) % 4 : 0;
    pen.fillStyle = "rgba(29,20,43,.35)";
    pen.fillRect(Math.round(px) - 5 - cx, Math.round(py) + 5 - cy, 10, 2);
    pen.save();
    pen.translate(Math.round(px) - cx, Math.round(py) - 18 - cy);
    if (face === 2 && flip) pen.scale(-1, 1);
    pen.drawImage(hero, f * 16, face * 24, 16, 24, -8, 0, 16, 24);
    pen.restore();
    pen.drawImage(D.above, D.x0 * T - cx, D.y0 * T - cy);
    for (const tip of D.tips) {
      if (tip.x + T < cx || tip.x > cx + VW || tip.y + T < cy || tip.y > cy + VH) continue;
      const gust = t ? Math.sin(t * 2.2 - tip.phase) + 0.36 * Math.sin(t * 4.4 - tip.phase) : 0;
      pen.drawImage(
        sheet,
        (tip.tile % COLUMNS) * T,
        Math.floor(tip.tile / COLUMNS) * T,
        T,
        T,
        tip.x - cx + Math.round(gust * 0.7),
        tip.y - cy,
        T,
        T,
      );
    }
    if (out && t)
      for (const s of place.smoke) {
        const x = s.x * T - cx,
          y = s.y * T - cy;
        if (x >= -24 && x < VW + 10 && y >= 0 && y < VH + 40)
          chimney(pen, t + hash(s.x, s.y, 47) * 3, x, y);
      }
    // Dusk, with a hole for every lamp
    const L = light.getContext("2d")!;
    L.globalCompositeOperation = "source-over";
    L.fillStyle = out ? "rgb(225,224,238)" : "rgb(140,120,150)";
    L.fillRect(0, 0, VW, VH);
    L.globalCompositeOperation = "lighter";
    L.imageSmoothingEnabled = false;
    const lamp = (x: number, y: number, r: number, k: number) => {
      const R = r * T * (1 + (t ? Math.sin(t * 7 + k) * 0.012 : 0));
      if (x + R < cx || y + R < cy || x - R > cx + VW || y - R > cy + VH) return;
      L.drawImage(
        glow,
        Math.round(x - R - cx),
        Math.round(y - R - cy),
        Math.round(R * 2),
        Math.round(R * 2),
      );
    };
    place.lights.forEach((l, k) => lamp(l.x * T + 8, l.y * T + 8, l.r, k));
    L.globalAlpha = 0.35;
    lamp(px, py - 4, 3.4, 0);
    L.globalAlpha = 1;
    pen.globalCompositeOperation = "multiply";
    pen.drawImage(light, 0, 0);
    pen.globalCompositeOperation = "source-over";
    if (out && t)
      for (let k = 0; k < 16; k++) {
        const x = (hash(k, 1, 50) * VW * 2 + Math.sin(t * 0.7 + k) * 14 - cx * 0.9) % (VW + 20),
          y = (hash(k, 2, 50) * VH * 2 + Math.cos(t * 0.9 + k * 2) * 9 - cy * 0.9) % (VH + 20),
          on = Math.sin(t * 2 + k * 1.7);
        if (on > 0.2) {
          pen.fillStyle = on > 0.75 ? "#fff3b0" : "#d9c45f";
          pen.fillRect(
            Math.round((x + VW + 20) % (VW + 20)),
            Math.round((y + VH + 20) % (VH + 20)),
            1,
            1,
          );
        }
      }
    if (bones > 0) {
      const r = bones * Math.hypot(VW, VH) * (1.1 - 0.35 * bones),
        x = Math.round(px) - cx,
        y = Math.round(py) - cy;
      pen.save();
      if (bones < 1) {
        disc(pen, x, y, r);
        pen.clip();
      }
      pen.drawImage(D.bones, D.x0 * T - cx, D.y0 * T - cy);
      pen.strokeStyle = "#f6e8c9";
      pen.strokeRect(x - 5.5, y - 0.5, 10, 7);
      pen.restore();
      if (bones < 1) {
        pen.strokeStyle = "#ffd36b";
        pen.beginPath();
        pen.arc(x, y, r, 0, 7);
        pen.stroke();
      }
    }
    // Names stay sharp: they are text over the canvas, not pixels in it.
    const tags = tagsBox;
    let used = 0;
    if (bones > 0.35 && iris === 1)
      for (const d of D.labels) {
        const X = d.x * T + 8 - cx,
          Y = d.y * T - 2 - cy;
        if (X < 0 || Y < 0 || X >= VW || Y > VH) continue;
        const e = (tags.children[used] ??
          tags.appendChild(document.createElement("span"))) as HTMLElement;
        used++;
        if (e.dataset.file !== d.file || e.firstChild?.textContent !== destination(d.title)) {
          const file = document.createElement("small");
          file.textContent = d.file;
          e.dataset.file = d.file;
          e.replaceChildren(destination(d.title), file);
        }
        e.hidden = false;
        e.style.transform = `translate(clamp(4px, calc(${X * Z}px - 50%), calc(100cqw - 100% - 4px)), max(4px, calc(${Y * Z}px - 100%)))`;
      }
    for (let k = used; k < tags.children.length; k++)
      (tags.children[k] as HTMLElement).hidden = true;
    if (iris < 1) {
      const r = iris * iris * Math.hypot(VW, VH) * 0.6;
      pen.save();
      pen.beginPath();
      pen.rect(0, 0, VW, VH);
      const x = Math.round(px) - cx,
        y = Math.round(py) - 6 - cy;
      for (let j = -Math.ceil(r); j <= r; j++) {
        const w = Math.sqrt(Math.max(0, r * r - j * j)) | 0;
        pen.rect(x - w, y + j, w * 2, 1);
      }
      pen.clip("evenodd");
      pen.fillStyle = "#0f0d17";
      pen.fillRect(0, 0, VW, VH);
      pen.restore();
    }

    const sign = place.signs.find((s) => Math.hypot(s.x + 0.5 - px / T, s.y + 0.5 - py / T) < 1.8);
    box.hidden = !sign || iris < 1 || bones > 0;
    if (sign) {
      box.textContent = sign.text;
      box.style.left = (sign.x * T + 8 - cx) * Z + "px";
      box.style.top = (sign.y * T - 20 - cy) * Z + "px";
    }
    if (mapOn) dot(walk);
  }
  return { load, paint, cellAt, size };
}

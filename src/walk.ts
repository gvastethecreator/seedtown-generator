import {
  T,
  indexOf,
  inside,
  solidAt,
  walkable,
  type Cell,
  type Door,
  type Place,
  type World,
} from "./place";

export class Walk {
  place: Place;
  px = 0;
  py = 0;
  face = 0;
  flip = false;
  walked = 0;
  moving = false;
  private route: Cell[] = [];

  constructor(readonly world: World) {
    this.place = world.places[0];
    this.arrive(this.place.start);
  }

  private arrive(at: Cell) {
    this.stop();
    this.px = at.x * T + 8;
    this.py = at.y * T + 8;
  }

  enter(door: Door) {
    this.place = this.world.places.find((p) => p.id === door.to)!;
    this.face = door.to === "world" || door.id.startsWith("down") ? 0 : 1;
    this.arrive(door.at);
  }

  stop() {
    this.route = [];
    this.moving = false;
  }

  goTo(cell: Cell) {
    const p = this.place;
    if (!inside(p, cell)) return;
    const to =
      p.doors.find(
        ({ house: h }) =>
          h && cell.x >= h.x && cell.y >= h.y && cell.x < h.x + h.w && cell.y < h.y + h.h,
      ) ?? cell;
    const me = { x: Math.floor(this.px / T), y: Math.floor((this.py + 3) / T) };
    const back = walkable(this.world.tiles, p, me, to);
    let i = indexOf(p, to);
    if (back[i] < 0) return;
    this.route = [];
    while (back[i] !== i) {
      this.route.push({ x: i % p.w, y: Math.floor(i / p.w) });
      i = back[i];
    }
    // Align the body with the lane before rounding the first corner.
    this.route.push(me);
  }

  private blocked(x: number, y: number) {
    for (const a of [-5, 4.999])
      for (const b of [-0.5, 6.499]) {
        if (solidAt(this.world.tiles, this.place, Math.floor((x + a) / T), Math.floor((y + b) / T)))
          return true;
      }
    return false;
  }

  step(dt: number, dx: number, dy: number): Door | undefined {
    let distance = 88 * dt;
    if (dx || dy) this.route = [];
    while (this.route.length) {
      const target = this.route.at(-1)!;
      dx = target.x * T + 8 - this.px;
      dy = target.y * T + 8 - this.py;
      const gap = Math.hypot(dx, dy);
      if (gap > 0.001) {
        distance = Math.min(distance, gap);
        break;
      }
      this.route.pop();
    }
    const length = Math.hypot(dx, dy);
    this.moving = length > 0.001;
    if (!this.moving) return;
    const q = distance / length;
    if (dx && !this.blocked(this.px + dx * q, this.py)) this.px += dx * q;
    if (dy && !this.blocked(this.px, this.py + dy * q)) this.py += dy * q;
    this.walked += dt * 8;
    if (Math.abs(dx) > Math.abs(dy)) {
      this.face = 2;
      this.flip = dx < 0;
    } else this.face = dy < 0 ? 1 : 0;
    return this.place.doors.find(
      (d) => d.x === Math.floor(this.px / T) && d.y === Math.floor((this.py + 3) / T),
    );
  }
}

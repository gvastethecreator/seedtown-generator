import { language, refreshLinks } from "./language";
import { text, interfaceText, destination } from "./text";
import { controls, type Action } from "./controls";
import { downloads } from "./download";
import { expandableMap } from "./map";
import type { Result } from "./generate.worker";
import { T, type Door } from "./place";
import { renderer } from "./render";
import { Walk } from "./walk";

const root = document.querySelector("main")!;
const screen = root.querySelector("canvas")!;
const dialog = root.querySelector<HTMLDialogElement>(".take")!;
const number = root.querySelector("input")!;
const title = root.querySelector<HTMLElement>(".name")!;
const map = root.querySelector<HTMLElement>(".map")!;
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const draw = renderer(root, screen);
const atlas = expandableMap(map);
const take = downloads(dialog, screen);
const inputs = controls(screen, act, open, (x, y) => {
  if (walk && !busy && !next && iris === 1) walk.goTo(draw.cellAt(walk, x, y));
});

let walk: Walk | undefined, next: Door | undefined;
let iris = 1,
  bones = 0,
  bonesOn = false,
  busy = false,
  visible = true,
  last = 0,
  raf = 0;
let named = "";

function say(name: string, line = "") {
  if (name === named) return;
  named = name;
  title.children[0].textContent = name;
  title.children[1].textContent = line;
  title.classList.remove("on");
  void title.offsetWidth;
  title.classList.add("on");
}

function whereabouts(w: Walk) {
  if (w.place.id !== "world") return say(destination(w.place.title));
  const distance = (t: { x: number; y: number }) => Math.hypot(t.x - w.px / T, t.y - w.py / T);
  const town = w.world.towns.reduce((a, b) => (distance(a) < distance(b) ? a : b));
  if (distance(town) < 19) {
    const kind = town.type === "capital" ? "Capital" : town.type === "port" ? "Port" : "Village";
    say(
      town.name,
      text(
        `${kind} of ${town.population.toLocaleString("en-US")}`,
        `${town.type === "capital" ? "Capital" : town.type === "port" ? "Puerto" : "Aldea"} de ${town.population.toLocaleString("es-AR")} habitantes`,
      ),
    );
  } else if (distance(town) > 24) named = "";
}

function setBusy(value: boolean) {
  busy = value;
  root.classList.toggle("busy", value);
  root
    .querySelectorAll<HTMLButtonElement>(".bar button")
    .forEach((b) => (b.disabled = value || (!walk && b.dataset.k !== "another")));
  number.readOnly = value;
}

function open(seed: string, missing = false) {
  if (busy || dialog.open || atlas.open) return;
  if (!map.hidden) act("map");
  if (bonesOn) act("bones");
  setBusy(true);
  say(raising());
  inputs.clear();
  walk?.stop();
  let worker: Worker | undefined;
  const finish = (result: Result) => {
    worker?.terminate();
    named = "";
    if ("error" in result) {
      setBusy(false);
      number.value = number.defaultValue;
      if (!walk && result.error === "empty" && seed !== "28") {
        open("28", true);
        return;
      }
      say(result.error === "empty" ? empty() : failed());
    } else {
      const world = result.world;
      draw.load(world);
      walk = new Walk(world);
      next = undefined;
      iris = calm.matches ? 1 : 0;
      setBusy(false);
      if (missing) say(empty(), world.name);
      else whereabouts(walk);
      number.value = number.defaultValue = world.seed;
      const url = new URL(location.href);
      url.searchParams.set("seed", world.seed);
      history.replaceState(null, "", url);
      refreshLinks();
    }
    wake();
  };
  try {
    worker = new Worker(new URL("./generate.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (e: MessageEvent<Result>) => finish(e.data);
    worker.onerror = () => finish({ error: "failed" });
    worker.postMessage(seed);
  } catch {
    finish({ error: "failed" });
  }
}

function act(key: Action) {
  if (busy) return;
  if (key === "another") {
    open(String(Math.floor(Math.random() * 1e6)));
    return;
  }
  if (!walk) return;
  if (key === "escape") {
    if (!map.hidden) key = "map";
    else if (bonesOn) key = "bones";
    else {
      walk.stop();
      return;
    }
  }
  if (key === "take") {
    inputs.clear();
    walk.stop();
    take(walk.world);
    return;
  }
  if (key === "bones") {
    bonesOn = !bonesOn;
    // The welcome text would cover destination labels.
    title.classList.remove("on");
  }
  if (key === "map") map.hidden = !map.hidden;
  root
    .querySelector(`[data-k="${key}"]`)!
    .setAttribute("aria-pressed", String(key === "bones" ? bonesOn : !map.hidden));
  wake();
}

function frame(now: number) {
  raf = 0;
  if (!walk || !visible || document.hidden || busy || dialog.open || atlas.open) return;
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  if (!next && iris === 1) {
    const { x, y } = inputs.movement();
    next = walk.step(dt, x, y);
    if (next) inputs.clear();
    else if (walk.moving) whereabouts(walk);
  }
  if (next) {
    iris = calm.matches ? 0 : Math.max(0, iris - dt / 0.3);
    if (!iris) {
      walk.enter(next);
      next = undefined;
      whereabouts(walk);
    }
  } else iris = Math.min(1, iris + dt / 0.3);
  if (calm.matches) iris = 1;
  const aim = bonesOn ? 1 : 0;
  bones = calm.matches
    ? aim
    : bones + Math.sign(aim - bones) * Math.min(Math.abs(aim - bones), dt / 0.6);
  draw.paint(walk, now, calm.matches, iris, bones, !map.hidden);
  wake();
}
function wake() {
  if (!raf && walk && visible && !document.hidden && !busy && !dialog.open && !atlas.open)
    raf = requestAnimationFrame(frame);
}
function resume() {
  if (document.hidden || !visible) inputs.clear();
  last = performance.now();
  wake();
}
document.addEventListener("visibilitychange", resume);
dialog.addEventListener("close", resume);
atlas.addEventListener("close", resume);
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  resume();
}).observe(root);
new ResizeObserver(() => {
  draw.size();
  wake();
}).observe(root);
draw.size();
language(() => {
  interfaceText();
  root.style.visibility = "";
  named = "";
  if (busy) say(raising());
  else if (walk && !bonesOn) whereabouts(walk);
  else if (!walk && title.classList.contains("on")) say(failed());
});
open(new URLSearchParams(location.search).get("seed") ?? "28");
function raising() {
  return text("Raising the land", "Creando el mundo");
}
function empty() {
  return text("No towns in this number. Try another.", "Este número no tiene pueblos. Probá otro.");
}
function failed() {
  return text(
    "The world could not be made. Try again.",
    "No se pudo crear el mundo. Probá de nuevo.",
  );
}

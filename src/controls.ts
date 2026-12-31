export type Action = "bones" | "map" | "another" | "take" | "escape";
const shortcuts: Record<string, Action> = {
  x: "bones",
  m: "map",
  r: "another",
  e: "take",
  escape: "escape",
};
const movementKeys = new Set([
  "arrowup",
  "arrowdown",
  "arrowleft",
  "arrowright",
  "w",
  "a",
  "s",
  "d",
]);

export function controls(
  screen: HTMLCanvasElement,
  act: (key: Action) => void,
  open: (seed: string) => void,
  tap: (x: number, y: number) => void,
) {
  const held = new Set<string>();
  const input = document.querySelector("input")!;
  const bar = document.querySelector<HTMLElement>(".bar")!;
  const hint = document.querySelector(".hint")!;
  const focus = () => screen.focus({ preventScroll: true });

  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey || document.querySelector("dialog[open]")) return;
    if (e.target === input) {
      if (e.key === "Escape") {
        input.value = input.defaultValue;
        focus();
      }
      return;
    }
    const key = e.key.toLowerCase();
    if (movementKeys.has(key)) {
      e.preventDefault();
      if (document.activeElement !== screen) focus();
      held.add(key);
      hint.classList.add("off");
    } else if (shortcuts[key]) {
      e.preventDefault();
      if (!e.repeat) act(shortcuts[key]);
    }
  });
  window.addEventListener("keyup", (e) => held.delete(e.key.toLowerCase()));
  const clear = () => held.clear();
  screen.addEventListener("blur", clear);
  window.addEventListener("blur", clear);
  screen.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    focus();
    hint.classList.add("off");
    tap(e.clientX, e.clientY);
  });
  bar.addEventListener("click", (e) => {
    const action = (e.target as HTMLElement).closest("button")?.dataset.k as Action | undefined;
    if (!action) return;
    act(action);
    if (action !== "take") focus();
  });
  input.form!.addEventListener("submit", (e) => {
    e.preventDefault();
    open(input.value);
    focus();
  });
  input.addEventListener("change", () => {
    if (!input.value) input.value = input.defaultValue;
  });

  const pressed = (arrow: string, key: string) => Number(held.has(arrow) || held.has(key));
  function movement() {
    return {
      x: pressed("arrowright", "d") - pressed("arrowleft", "a"),
      y: pressed("arrowdown", "s") - pressed("arrowup", "w"),
    };
  }
  return { movement, clear };
}

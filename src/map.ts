// Keep the same marker and town labels when moving from the corner to the full map.
export function expandableMap(map: HTMLElement) {
  const dialog = document.querySelector<HTMLDialogElement>(".atlas")!;
  const view = dialog.querySelector<HTMLElement>(".viewport")!;
  const chart = map.querySelector<HTMLElement>(".chart")!;
  const marker = chart.querySelector("i")!;
  const expand = map.querySelector("button")!;
  const [close, less, more] = dialog.querySelectorAll("button");
  const scale = dialog.querySelector("output")!;
  let zoom = 1;

  function resize(next: number) {
    // Start at the player. After a pan, keep the point under the middle of the viewport.
    const paper = chart.getBoundingClientRect(),
      frame = view.getBoundingClientRect();
    const x =
      zoom === 1
        ? marker.offsetLeft / chart.clientWidth
        : (frame.left + view.clientWidth / 2 - paper.left) / paper.width;
    const y =
      zoom === 1
        ? marker.offsetTop / chart.clientHeight
        : (frame.top + view.clientHeight / 2 - paper.top) / paper.height;
    zoom = Math.max(1, Math.min(next, 3));
    dialog.style.setProperty("--zoom", String(zoom));
    scale.value = zoom + "×";
    // Move focus before disabling the active button. Otherwise the browser
    // drops it on the body and the next key misses the dialog.
    if (
      (zoom === 1 && document.activeElement === less) ||
      (zoom === 3 && document.activeElement === more)
    ) {
      view.focus({ preventScroll: true });
    }
    less.disabled = zoom === 1;
    more.disabled = zoom === 3;
    view.scrollTo(
      x * chart.clientWidth - view.clientWidth / 2,
      y * chart.clientHeight - view.clientHeight / 2,
    );
  }

  expand.onclick = () => {
    view.append(chart);
    dialog.showModal();
    resize(1);
  };
  dialog.onclose = () => {
    map.prepend(chart);
    expand.focus({ preventScroll: true });
  };
  close.onclick = () => dialog.close();
  less.onclick = () => resize(zoom - 1);
  more.onclick = () => resize(zoom + 1);
  dialog.onkeydown = (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.key.toLowerCase() === "m") {
      e.stopPropagation();
      dialog.close();
    } else if (e.key === "+" || e.key === "=" || e.key === "-") {
      e.preventDefault();
      resize(zoom + (e.key === "-" ? -1 : 1));
    } else if (e.key.startsWith("Arrow")) {
      e.preventDefault();
      const dx = Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft");
      const dy = Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp");
      view.scrollBy(dx * 48, dy * 48);
    }
  };
  // Touch uses native two-axis scrolling. Mouse users can also drag the map.
  view.onpointerdown = (e) => {
    if (zoom === 1 || e.pointerType !== "mouse" || e.button !== 0) return;
    view.setPointerCapture(e.pointerId);
    const x = e.clientX + view.scrollLeft,
      y = e.clientY + view.scrollTop;
    view.onpointermove = (p) => view.scrollTo(x - p.clientX, y - p.clientY);
  };
  view.onlostpointercapture = () => (view.onpointermove = null);
  return dialog;
}

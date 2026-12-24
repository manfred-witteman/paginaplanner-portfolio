// Portfolio adaptation of the fix in the original drawPage (web/js/page.js) and pointer handling (web/planner.js),
// 24 October 2026. Same rules and event order; the DOM, global state and page renderer are passed in so it runs alone.

export function createRedrawGate({ target, isOnPage, draw, later = (fn) => setTimeout(fn) }) {
  let pressed = false; // pointer is down on the page
  let holding = false; // redraws wait
  let postponed = false; // a redraw was requested while holding

  // `duringDrag` is for a redraw that belongs to the gesture itself, such as opening a photo crop.
  function redraw({ duringDrag = false } = {}) {
    if (holding && !duringDrag) { postponed = true; return; }
    postponed = false;
    draw();
  }

  function release() {
    pressed = false;
    if (!holding) return;
    holding = false;
    later(() => { if (postponed) redraw(); }); // after the page's own pointerup handler
  }

  target.addEventListener("pointerdown", (e) => {
    release();
    if (!isOnPage(e.target)) return;
    pressed = true;
    // A task, not a microtask: with a real click, microtasks run before the page's own listener. A click that selects
    // something must still be able to redraw at once.
    later(() => { if (pressed) holding = true; });
  }, true);
  // A release outside the window is not always reported, so a move without a pressed button also counts as one.
  target.addEventListener("pointermove", (e) => { if ((pressed || holding) && e.buttons === 0) release(); }, true);
  for (const type of ["pointerup", "pointercancel"]) target.addEventListener(type, release, true);
  target.addEventListener("blur", (e) => { if (e.target === target) release(); }); // the window, not an input field

  return { redraw, state: () => ({ holding, postponed }) };
}

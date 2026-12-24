import test from "node:test";
import assert from "node:assert/strict";
import { createRedrawGate } from "../case-studies/redraw-during-drag/redraw-gate.mjs";

// A page whose draw() replaces its handle, as pg.innerHTML did in the planner. Tasks run only when the test says so.
function setup() {
  const target = new EventTarget(), tasks = [];
  const page = { handle: { connected: true }, draws: 0 };
  const draw = () => { page.handle.connected = false; page.handle = { connected: true }; page.draws++; };
  let onPage = true;
  const gate = createRedrawGate({ target, isOnPage: () => onPage, draw, later: (fn) => tasks.push(fn) });
  return {
    page, draw, gate, target,
    fire: (type, props = {}) => target.dispatchEvent(Object.assign(new Event(type), props)),
    runTasks: () => { while (tasks.length) tasks.shift()(); },
    pressOutsidePage: () => { onPage = false; },
  };
}

test("The original defect: an ungated redraw detaches the handle being dragged", () => {
  const { page, draw } = setup();
  const dragged = page.handle;
  draw();
  assert.equal(dragged.connected, false);
});

test("Redraws during a drag wait, and run once after release", () => {
  const s = setup(), dragged = s.page.handle;
  s.fire("pointerdown"); s.runTasks();
  s.gate.redraw(); s.gate.redraw(); s.gate.redraw();
  assert.equal(dragged.connected, true);
  assert.equal(s.page.draws, 0);
  s.fire("pointerup"); s.runTasks();
  assert.equal(s.page.draws, 1);
  assert.deepEqual(s.gate.state(), { holding: false, postponed: false });
});

test("A press that selects immediately can still redraw", () => {
  const s = setup();
  s.fire("pointerdown");
  s.gate.redraw(); // the page's own pointerdown handler, before the next task
  assert.equal(s.page.draws, 1);
});

test("A quick click does not leave the gate closed", () => {
  const s = setup();
  s.fire("pointerdown"); s.fire("pointerup"); s.runTasks();
  assert.equal(s.gate.state().holding, false);
});

test("A redraw that belongs to the gesture is not postponed", () => {
  const s = setup();
  s.fire("pointerdown"); s.runTasks();
  s.gate.redraw({ duringDrag: true });
  assert.equal(s.page.draws, 1);
});

test("A press outside the page does not hold redraws", () => {
  const s = setup();
  s.pressOutsidePage(); s.fire("pointerdown"); s.runTasks(); s.gate.redraw();
  assert.equal(s.page.draws, 1);
});

for (const [name, type, props] of [
  ["a move without a pressed button", "pointermove", { buttons: 0 }],
  ["a cancelled pointer", "pointercancel", {}],
  ["the window losing focus", "blur", {}],
]) test(`A missed release is recovered by ${name}`, () => {
  const s = setup();
  s.fire("pointerdown"); s.runTasks(); s.gate.redraw();
  s.fire("pointermove", { buttons: 1 }); s.runTasks();
  assert.equal(s.page.draws, 0);
  s.fire(type, props); s.runTasks();
  assert.equal(s.page.draws, 1);
});

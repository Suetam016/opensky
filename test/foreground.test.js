const { test } = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const { trackForeground } = require("../app/foreground");

for (const event of ["before-quit", "closed", "destroyed"]) {
  test("foreground polling stops on " + event, (t) => {
    const app = new EventEmitter();
    const bar = new EventEmitter();
    let destroyed = false,
      focused = true,
      calls = 0,
      tick;
    bar.isDestroyed = () => destroyed;
    bar.isFocused = () => {
      if (destroyed) throw Error("Object has been destroyed");
      return focused;
    };
    const handle = { unref() {} };
    t.mock.method(global, "setInterval", (fn, ms) => {
      assert.equal(ms, 200);
      tick = fn;
      return handle;
    });
    const clear = t.mock.method(global, "clearInterval", (id) =>
      assert.equal(id, handle),
    );
    trackForeground(app, bar, () => calls++);
    tick();
    assert.equal(calls, 0);
    focused = false;
    tick();
    assert.equal(calls, 1);
    if (event === "before-quit") app.emit(event);
    if (event === "closed") bar.emit(event);
    if (event !== "destroyed") assert.equal(clear.mock.callCount(), 1);
    destroyed = true;
    for (let i = 0; i < 8; i++) tick();
    assert.equal(calls, 1);
    assert.equal(clear.mock.callCount(), 1);
    assert.equal(app.listenerCount("before-quit"), 0);
    assert.equal(bar.listenerCount("closed"), 0);
  });
}

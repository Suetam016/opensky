// unref alone still allows ticks while Electron is tearing down its windows.
function trackForeground(app, bar, remember) {
  let stopped = false;
  function stop() {
    if (stopped) return;
    stopped = true;
    clearInterval(timer);
    app.off("before-quit", stop);
    bar.off("closed", stop);
  }
  const timer = setInterval(() => {
    if (stopped || bar.isDestroyed()) return stop();
    if (!bar.isFocused()) remember();
  }, 200);
  timer.unref();
  app.once("before-quit", stop);
  bar.once("closed", stop);
}
module.exports = { trackForeground };

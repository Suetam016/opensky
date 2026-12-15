const fs = require("node:fs");
const path = require("node:path");

// Local, append-only usage log (JSON Lines) for diagnosing why a command
// did or did not run: what was heard/typed, whether it matched a local
// shortcut or went to the model, how long each stage took, which actions
// ran, and why it paused or failed.
//
// Privacy: this never leaves the machine, screenshots/audio are never
// written, and fields that look like credentials or media payloads are
// dropped. Set OPENSKY_USAGE_LOG=0 to disable it entirely.
const sensitive =
  /^(?:image|images|audio|frame|api_?key|key|token|password|secret|authorization)$/i;

function clean(value, depth = 0) {
  if (typeof value === "string") {
    if (value.startsWith("data:")) return "[data omitted]";
    return value.length > 500 ? value.slice(0, 500) + "…" : value;
  }
  if (value == null || typeof value === "number" || typeof value === "boolean")
    return value;
  if (depth > 3) return undefined;
  if (Array.isArray(value))
    return value.slice(0, 16).map((item) => clean(item, depth + 1));
  if (typeof value === "object") {
    const out = {};
    for (const [key, item] of Object.entries(value)) {
      if (sensitive.test(key)) continue;
      const cleaned = clean(item, depth + 1);
      if (cleaned !== undefined) out[key] = cleaned;
    }
    return out;
  }
  return undefined;
}

function createUsageLog({
  file,
  maxBytes = 1024 * 1024,
  now = () => new Date(),
  enabled = process.env.OPENSKY_USAGE_LOG !== "0",
} = {}) {
  const log = (event, fields = {}) => {
    if (!enabled || !file) return;
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      try {
        if (fs.statSync(file).size > maxBytes) fs.renameSync(file, file + ".1");
      } catch {}
      const entry = {
        ts: now().toISOString(),
        event: String(event),
        ...clean(fields),
      };
      fs.appendFileSync(file, JSON.stringify(entry) + "\n", { mode: 0o600 });
    } catch {
      // Logging must never break a command.
    }
  };
  return { log, file, enabled };
}

module.exports = { createUsageLog };

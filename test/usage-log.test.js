const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { createUsageLog } = require("../app/usage-log");
const { local } = require("../app/commands");

test("usage log appends JSON lines and drops media and credentials", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "opensky-log-"));
  const file = path.join(dir, "logs", "usage.jsonl");
  const usage = createUsageLog({
    file,
    now: () => new Date("2026-12-15T18:00:00Z"),
  });
  usage.log("transcript", {
    text: "abro o chrome",
    image: "data:image/jpeg;base64,AAAA",
    apiKey: "secret",
    frame: "data:image/png;base64,BBBB",
  });
  usage.log("route", { route: "local" });
  const lines = fs
    .readFileSync(file, "utf8")
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
  assert.deepEqual(lines, [
    {
      ts: "2026-12-15T18:00:00.000Z",
      event: "transcript",
      text: "abro o chrome",
    },
    { ts: "2026-12-15T18:00:00.000Z", event: "route", route: "local" },
  ]);
});

test("usage log rotates and can be disabled", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "opensky-log-"));
  const file = path.join(dir, "usage.jsonl");
  const usage = createUsageLog({ file, maxBytes: 10 });
  usage.log("first", { text: "x".repeat(50) });
  usage.log("second");
  assert.match(fs.readFileSync(file + ".1", "utf8"), /"first"/);
  assert.match(fs.readFileSync(file, "utf8"), /"second"/);
  const off = createUsageLog({
    file: path.join(dir, "off.jsonl"),
    enabled: false,
  });
  off.log("never");
  assert.equal(fs.existsSync(path.join(dir, "off.jsonl")), false);
});

test("Portuguese open commands match locally, exactly", () => {
  for (const [input, text] of [
    ["abro o chrome", "chrome"],
    ["Abra o Chrome.", "chrome"],
    ["abre o navegador", "browser"],
    ["abrir a calculadora", "calculator"],
    ["abra as configurações", "settings"],
    ["abro os arquivos", "files"],
  ])
    assert.deepEqual(local(input, "pt-BR"), { action: "open", text }, input);
  // No fuzzy matching: extra words still go to the model.
  assert.equal(local("abro o chrome e clico em entrar", "pt-BR"), undefined);
  assert.equal(local("não abro o chrome", "pt-BR"), undefined);
});

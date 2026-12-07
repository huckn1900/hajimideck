import { test } from "node:test";
import assert from "node:assert/strict";

function deferred() {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
}

async function checkParallelBoot(missing) {
  const { boot } = await import(`../jamma.js?test=${missing}`);
  const download = deferred();
  const script = deferred();
  const runtime = deferred();
  const names = ["window", "document", "fetch", "location"];
  const previous = new Map(names.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
  const files = new Map();
  const pending = new Set();
  let mainStarted = false;
  Object.assign(globalThis, {
    location: { href: "https://arcade.example/" },
    fetch: async (url) => url === "roms/crszone.zip" ? download.promise : new Response(null, { status: 404 }),
    window: {
      addEventListener() {},
      MainLoop: { preMainLoop: [] },
      FS: { mkdirTree() {}, writeFile: (name, bytes) => files.set(name, bytes) },
    },
    document: {
      createElement: () => ({}),
      addEventListener() {},
      body: { appendChild: () => script.resolve() },
    },
  });
  try {
    const booting = boot({
      core: "core.js", driver: "crszone", canvas: {}, loadCoreWithRoms: true,
      roms: { "crszone.zip": "roms/crszone.zip" },
    });
    const result = booting.catch((error) => error);
    // The script must be requested even though the archive is still pending.
    await Promise.race([script.promise, new Promise((_, reject) => setImmediate(() => reject(Error("core waited for ROM"))))]);
    const module = window.Module;
    module.cwrap = () => () => {};
    module.addRunDependency = (name) => pending.add(name);
    module.removeRunDependency = (name) => {
      assert(pending.delete(name));
      mainStarted = !module.noInitialRun;
      module.onRuntimeInitialized();
      runtime.resolve();
    };
    module.preRun[0]();
    assert.equal(pending.size, 1);
    assert.equal(files.size, 0);
    assert.equal(mainStarted, false);
    download.resolve(missing ? new Response(null, { status: 404 }) : new Response(new Uint8Array([1, 2, 3])));
    await runtime.promise;
    assert.equal(pending.size, 0);
    const outcome = await result;
    if (missing) {
      assert.match(outcome.message, /crszone.zip -> not served/);
      assert.equal(mainStarted, false);
      assert.equal(files.size, 0);
    } else {
      assert.equal(outcome.driver, "crszone");
      assert.equal(mainStarted, true);
      assert.deepEqual(files.get("/roms/crszone.zip"), new Uint8Array([1, 2, 3]));
    }
  } finally {
    for (const [name, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    }
  }
}

test("MAME starts after a concurrent ROM download is mounted", () => checkParallelBoot(false));
test("a failed concurrent ROM download does not start MAME", () => checkParallelBoot(true));

import assert from "node:assert/strict";
import { pace60 } from "../jamma.js";

for (const refresh of [50, 60, 75, 90, 120, 144, 165]) {
  let time = 0;
  let accepted = 0;
  const pace = pace60(() => time);
  for (let frame = 0; frame < refresh * 20; frame++) {
    time = (frame + 1) * 1000 / refresh;
    if (pace()) accepted++;
  }
  assert.ok(Math.abs(accepted - 20 * Math.min(refresh, 60)) <= 1, `${refresh} Hz accepted ${accepted} frames`);
}

const jitter = [0.3, -0.3, 0.2, -0.2];
let now = 0;
let accepted = 0;
const pace = pace60(() => now);
for (let frame = 0; frame < 600; frame++) {
  now = frame * 1000 / 60 + jitter[frame % jitter.length];
  if (pace()) accepted++;
}
assert.ok(accepted >= 599);
now += 2000;
assert.equal(pace(), true);
now += 1;
assert.equal(pace(), false);

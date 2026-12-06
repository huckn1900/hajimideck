# Browser benchmark records

`results.ndjson` has one record per measured window. Compare the same game, core, phase, hardware, browser, audio settings, viewport, and instrumentation. Record the build revision and core SHA-256. Allow warm-up, sample a steady scene for at least 15 seconds, and repeat matched windows. Record input and scene transitions separately from frame measurements.

`mame-capture.cjs` samples a running MAME cabinet from a Playwright `page`. Keep the page visible in Chromium's foreground and allow audio to start with a real click. For example, in an existing Playwright test, after confirming the phase on the actual game screen:

```js
const { captureMame } = require("./benchmarks/mame-capture.cjs");
const sample = await captureMame(page, 15000);
```

`canvasFps` measures frames delivered by canvas capture to the browser video compositor. `changedCanvasFps` counts visual changes on a 32×24 sample. This is independent of the rate of core callbacks and does not measure a physical monitor. `speed` comes from the difference in MAME scheduler time divided by wall time. Capture adds some graphics work, so use the same sampler for both sides of an A/B. A dark frame can be a normal scene transition. Measure flicker within a stable phase and compare the frame sequence. Core callbacks and audio metrics are reported separately. Sample shortfalls count pulls needing less than a full-rate sample buffer, including intentional stretching. Missing exports result in null core loop metrics.

For headless runs, record the CPU quota, available memory, and renderer. Take stage screenshots outside each measured window. Store browser, CPU, RAM, audio mode, launch arguments, phase, duration, and outcome with each result. Preserve the original ROM delivery policy and use locally authorized files for tests.

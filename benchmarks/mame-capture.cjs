async function captureMame(page, durationMs) {
  return page.evaluate(async (duration) => {
    const deck = window.__deck;
    const canvas = document.querySelector("#canvas");
    if (deck?.engine() !== "mame" || !deck.machine() || !canvas) {
      throw new Error("Start a MAME cabinet before sampling");
    }

    const video = document.createElement("video");
    const stream = canvas.captureStream(60);
    video.muted = true;
    video.srcObject = stream;
    const thumbnail = document.createElement("canvas");
    thumbnail.width = 32;
    thumbnail.height = 24;
    const ctx = thumbnail.getContext("2d", { willReadFrequently: true });

    let callback;
    let presented = 0;
    let changed = 0;
    let dark = 0;
    let previousSignature;
    const gaps = [];
    let previousFrameAt;

    function frame(now) {
      if (previousFrameAt !== undefined) gaps.push(now - previousFrameAt);
      previousFrameAt = now;
      presented++;
      ctx.drawImage(video, 0, 0, thumbnail.width, thumbnail.height);
      const pixels = ctx.getImageData(0, 0, thumbnail.width, thumbnail.height).data;
      let signature = 2166136261;
      let lit = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        const luma = pixels[i] + pixels[i + 1] + pixels[i + 2];
        signature = Math.imul(signature ^ luma, 16777619);
        if (luma >= 45) lit++;
      }
      if (previousSignature !== undefined && signature !== previousSignature) changed++;
      if (lit < 8) dark++;
      previousSignature = signature;
      callback = video.requestVideoFrameCallback(frame);
    }

    function snapshot() {
      return {
        wall: performance.now(),
        sim: deck.simTime(),
        ticks: deck.loopCalls(),
        audioPulls: deck.audio.ticks,
        underflows: deck.audio.padded,
        silence: deck.audio.silenced,
      };
    }

    try {
      await video.play();
      const start = snapshot();
      callback = video.requestVideoFrameCallback(frame);
      await new Promise(resolve => setTimeout(resolve, duration));
      const end = snapshot();
      const durationSeconds = (end.wall - start.wall) / 1000;
      gaps.sort((a, b) => a - b);
      return {
        game: deck.game(),
        durationSeconds,
        simulationStart: start.sim,
        simulationEnd: end.sim,
        speed: start.sim == null || end.sim == null ? null : (end.sim - start.sim) / durationSeconds,
        canvasFps: presented / durationSeconds,
        changedCanvasFps: changed / durationSeconds,
        darkFrames: dark,
        p95FrameGapMs: gaps[Math.floor((gaps.length - 1) * 0.95)] ?? null,
        coreLoopFps: start.ticks == null || end.ticks == null ? null : (end.ticks - start.ticks) / durationSeconds,
        width: canvas.width,
        height: canvas.height,
        audioState: deck.audio.ctx?.state ?? "unavailable",
        audioPulls: end.audioPulls - start.audioPulls,
        audioSampleShortfalls: end.underflows - start.underflows,
        audioSilentPulls: end.silence - start.silence,
        stall: deck.stallReason(),
      };
    } finally {
      video.cancelVideoFrameCallback(callback);
      stream.getTracks().forEach(track => track.stop());
      video.srcObject = null;
    }
  }, durationMs);
}

module.exports = { captureMame };

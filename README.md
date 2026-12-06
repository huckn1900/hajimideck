# 哈基米 deck — Namco arcade cabinets in the browser

The cabinets in this page run as WebAssembly: arcade boards through MAME 0.289 compiled with
Emscripten (via [jamma](https://github.com/b-rucel/jamma)), and one console cabinet through a second
engine. Open it, pick a cabinet, press 投币 then START.

Controls on a desktop: mouse = aim (light-gun games), left click = fire, right click = pedal,
wheel = weapon swap, Space = coin, 1 = start, S/F/E/D = stick. On a phone the pad appears under
the screen. No keyboard? The on-screen buttons do the same thing.

## What actually runs (measured, not assumed)

| Cabinet | Works | Note |
| --- | --- | --- |
| Tokyo Wars (1996) | playable, 60 fps, full simulation speed | joystick + light gun |
| Aqua Jet (1996) | playable, 60 fps, full simulation speed | joystick |
| Alpine Racer 2 (1997) | playable: ~32–50 fps inside a race, running at ~76–88% of this cabinet's own pace (higher during its 12–18 s SYSTEM TEST). Needs 2 coins per game and three start presses to get past course / game mode / difficulty | Namco Super 22 ski-racing cabinet; steering is an analog-stick port (ADC.0), so the arrows only work while held |
| Time Crisis (1995) | playable, ~57–60 fps | light gun, pedal |
| Time Crisis II (1998) | boots, plays at ~25% of real time | System 23 board; sound follows the machine's pace instead of cracking up |
| Crisis Zone (1999) | boots through the System 23 self-test | [Current viewport, frame and scheduler measurements](docs/arcade-stability-results.md) |
| Virtua Cop (1994) | playable: 38-40 fps inside a level on the plain core, 44-46 fps on this site's core (the cabinet's own screen refresh is ~49Hz, so that is ~nine-tenths of machine speed) | Sega Model 2O; light gun. Its core divides the MB86234 TGP's clock, which is the interpreted device this cabinet pays for |
| Virtua Cop 2 (1995) | playable: 75-86 fps, above its own screen refresh | Sega Model 2A; light gun, plain core |
| Gunblade NY (1995) | plays at ~40% of real time: 11 fps on the plain core (unplayable), 19-23 fps inside a mission on this site's core, 22-24 fps on the same core linked with full wasm LTO | Sega Model 2B. Upstream models the gun as an analog-stick port, which only accumulates pointer motion, so the reticle drifted away from the cursor; this site's core keeps the ADSP-21062 clock at 1/3 and re-declares those four ports as absolute light-gun coordinates (same ranges, centred defaults, PORT_CROSSHAIR), with -lightgun_device lightgun passed for the cabinet |
| Virtual-On: Oratorio Tangram (1998) | playable: it leaves its own power-on self-test and renders real game frames — title/attract with the MechWarner, then a mission screen ("MISSION-01", "AREA: OH FLIGHT - FRESH REDE", "Objective: FLOATING CARRIER", MODE GROUND, mech + vehicle preview). Coins (5) and start (1) register, and all eleven twin-lever keys change the picture. Pace ~0.32x of realtime in rendered screens (~17 presented fps on this cabinet's 49 Hz), ~0.16x while the attract screen animates (~10 fps). Zero page exceptions, zero console errors, engine stall reason empty | Sega Model 3 step 2.0, PPC603r + Real3D. Two levers on one station (the panel photo marks them LEFT and RIGHT), so the left lever takes the arrows + Z/X and the right lever takes W/A/S/D + C/V; the M3_VON_KEYS core gives those button bits keyboard codes, which the driver does not declare. Audio hardware is compiled out (M3_NO_AUDIO) and the PPC is priced at 1/3 — a cost lever; the remaining cost is interpreted PPC + Real3D software raster, so 60 fps is not reachable |
| L.A. Machineguns (1998) | playable: self-test → title/attract → the three-panel "SHOOT TO SELECT" level page → a real mission. Coins register (CREDIT 3), aim at the stage panel and hold the left mouse button, then wait for the in-game countdown and briefing. Inside a mission the game's cyan reticle follows the pointer and left click (or left Ctrl) fires and changes the picture. Measured: title/level-select ~23 fps (0.4x of realtime), in-mission ~18 fps (~0.32x) | Sega Model 3 step 2.0, same core route as Virtual-On (model3_play_o3): audio out compiled out, PPC at 1/3, full wasm LTO. Three defects were fixed and measured: input device classes default off (the page passes "-lightgun_device lightgun" for gun cabinets, never "mouse", which is a relative device), the Emscripten SDL glue only stores pointer coordinates (the engine now reads SDL_GetMouseState), and the feed is in canvas backing-store pixels (the engine normalises against the window, 424x384 here, not the CSS layout box) |
| Time Crisis 3 (2004) | off the shelf: System 246 needs the game's tst1dvd0.chd disc, which this pipeline has no disc support for | not shown as a cabinet — the site shows nothing that cannot be played |
| Cobra: The Arcade (2005) | off the shelf: same System 246 board — needs two key ROMs plus a 40 GB DVD image, and MAME marks it MACHINE_NOT_WORKING | not shown as a cabinet, same rule |
| Silent Scope / Silent Scope 2 (1998/2001) | off the shelf: the gun is an IPT_AD_STICK port with no reproducible aiming through this pipeline | not shown as a cabinet, same rule |
| Mario Kart Wii (2008) | playable, on a second engine: [wasm-dolphin](https://github.com/dougchansan/wasm-dolphin)'s WebAssembly port of Dolphin. Measured here: 60–73 core fps, 57–71 presented fps, 100–104% game speed, audio running with signal (RMS 0.16–0.21), title → menu → course → driver → race all render real content | console cabinet, GameCube pad; on GitHub Pages it is locked (see below) |

Two boards are slower than realtime on a normal desktop CPU: that is the emulator, not the page.
Measured negatives: MAME's frameskip option and disabling sound do **not** raise the frame rate, and
this MAME build has no selectable 68k core. On the Sega Model 3 cabinet, dropping the scheduler's
quantum cap, linking the whole wasm with full LTO (-O3 instead of the -O2 cap), and rendering into a
buffer the size of the cabinet's own visible area instead of 640x480 all gained nothing or about one
frame per second — the cost there is interpreted PPC instructions and software rasterisation, which
code generation and buffer size cannot touch. Whether a coprocessor's clock is a lever is
board-specific, and it was measured per board by swapping cores at one fixed measurement point: on the
Namco R4650 boards it is not (dividing the main clock made things no better), on Sega Model 2O the
interpreted TGP is the lever (~+15% in a level), on Sega Model 2B the interpreted ADSP-21062 is the
lever (~1.8x in a mission), and on both Model 2 boards dividing the **main** CPU clock instead made it
worse — the game just waits on its own timer events. The page keeps those cabinets honest instead of
pretending — the audio output follows the machine's own pace rather than holding a stuck tone.

Wii cabinets do not come through the MAME pipeline: MAME 0.289 has no Wii driver and Wii ISOs are not
usable there. They come through [wasm-dolphin](https://github.com/dougchansan/wasm-dolphin) — upstream
Dolphin cross-compiled with Emscripten, its own PowerPC-to-WASM JIT, software rasterisation presented
through WebGPU. That engine is shipped in this site as the second engine, and it needs two browser
capabilities the page cannot force: WebGPU and SharedArrayBuffer, which require cross-origin isolation.
GitHub Pages cannot set response headers, so on Pages the console cabinets are locked. Two header-free
stand-ins were measured here and neither worked: a same-origin service worker that rewrites the document
response with both headers — Chrome served it `fromServiceWorker: true` with both headers present and
still reported `crossOriginIsolated === false` — and a `<meta http-equiv>` pair, which left the page
unisolated. A host that can send the headers (`bun serve.ts` does; Cloudflare or Netlify's `_headers`
can) unlocks it. Its disc is not shipped here either — RMCE01 is a 2.59 GB image,
far over the site's budget — so an unlocked cabinet asks the player for a disc file. Measured on this
browser, only a real file from the player's disk mounts: a File built from fetched chunks is rejected
by the engine's worker, a file parked in OPFS exceeds Chrome's quota, and the engine reads the disc
without copying it into page memory.

## How it is served

Everything is static files, so this works on GitHub Pages with no server:

    roms/*.zip            the ROM sets (MAME unpacks them itself)
    jamma.js              the loader, transpiled from the jamma checkout at build time
    cores/<core>/<core>.js       Emscripten glue
    cores/<core>/<core>.wasm.gz  the wasm, gzip-compressed; the page decompresses it
                                 (Pages serves no Content-Encoding, so 6 MB instead of 30 MB)
    cores/<core>/<core>.wasm     the uncompressed wasm, kept so a browser without
                                 DecompressionStream still boots
    art/*.jpg            flyer and marquee scans; games without art get the generated poster
    cores/dolphin/       the second engine: Dolphin's WebAssembly core (js glue + wasm, uncompressed —
                         the engine fetches the wasm itself, there is no decompression entry point)
    dolphin/src/         that engine's host code; the audio worklet processor is loaded through
                         import.meta.url, so the directory ships with it
    dolphin/LICENSE      the engine's licence, kept in the site for attribution

Asset paths are page-relative so the whole thing works under a project-page path.
`status.json` is a static stand-in for the dev server's `/status.json`; the page only reads
`rompath` from it.

## Run it locally

    bun build-site.ts            # assemble ../hajimideck
    bun serve-site.ts            # Pages-shaped static server on :8091
    bun serve.ts --port 8090     # dev server (serves deck.html + the jamma checkout)

The dev server's `?res=`, `?skip=`, `?sr=`, `?gz=0`, `?glitch=0`, `?boot=<id>`, `?args=`
parameters are there for measurement, not for players.

## Publishing on GitHub Pages

This folder is the whole site — push it and turn Pages on, no build step there:

    git init && git add -A && git commit -m "hajimideck"
    git remote add origin https://github.com/<user>/hajimideck.git
    git branch -M main && git push -u origin main
    # then: repo Settings -> Pages -> Source: Deploy from a branch -> branch main, root

Pages caps a published site at 1 GB and warns around 100 GB/month of bandwidth; Git LFS does not
work with Pages, so the binaries are committed as plain files. `.nojekyll` is included so Pages
serves the files as-is instead of running a Jekyll build over them. Pages also cannot set response
headers, and neither stand-in for them works: a `<meta http-equiv>` pair leaves the page unisolated, and
a service worker that rewrites the document with both headers is served `fromServiceWorker: true` while
Chrome still reports `crossOriginIsolated === false` — isolation is decided from the network response.
So the capabilities the second engine needs (cross-origin isolation, which SharedArrayBuffer requires)
cannot be granted there. Hosting that can send headers (Netlify's `_headers`, Cloudflare's `_headers`) unlocks it.

## Credits and licence

MAME is GPL-2.0 (the compiled cores are built from MAME 0.289 source in the jamma checkout); the
browser audio backend in those cores is JSMAME, BSD-3-Clause. The console cabinet runs
[wasm-dolphin](https://github.com/dougchansan/wasm-dolphin), a WebAssembly port of Dolphin, which is
GPL-2.0-or-later like Dolphin itself; its licence is shipped at `dolphin/LICENSE` and its core is
built from that project's sources. ROM images and disc images are Namco / Konami / Sega / Nintendo
copyrighted works, included here for play and research. The page and its artwork are original.

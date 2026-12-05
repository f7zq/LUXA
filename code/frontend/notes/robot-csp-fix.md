# The robot never moved: CSP blocked three.js (fixed 2026-12-04)

## What the owner saw
On /bot: a still image where the robot belongs, and the image was a screenshot of an error page
("Error response / Error code: 404 / Message: File not found"). So "the robot does not move" and
"there is a broken image" are the same bug.

## Why
`public/_headers` shipped `worker-src 'self'` and `connect-src 'self'`. three.js needs both blob: schemes:

- DRACOLoader creates its worker from a blob URL -> refused by worker-src.
- GLTFLoader reads the glb's embedded textures through blob URLs -> refused by connect-src.

The loader throws, `Robot3D.tsx` catches everything and leaves the still image in place by design.
So this was never about prefers-reduced-motion, saveData or deviceMemory: on any device the model
could not load. Verified on the deployed build with a desktop-class deviceMemory and reduced-motion off.

## The still image itself
`public/robot/luxa-poster.png` was a 512x512 screenshot of a 404 page, saved by an earlier capture
script that screenshotted a URL that did not exist. Replaced with a real render of the model
(transparent background, 512x512), captured from the live page with the CSP bypassed.

## The header now
`worker-src 'self' blob:; img-src 'self' data: blob:; connect-src 'self' blob:; script-src 'self' 'wasm-unsafe-eval'`
No remote host added anywhere; wasm-unsafe-eval only allows WebAssembly compilation (the draco decoder),
not JS eval.

## Verification
Replayed the deployed app with the new header injected via request interception: `.robot3d.live`
mounts, zero console errors, two canvas frames 900 ms apart differ. After the deploy, check the real
response header and the animation again.

## The bot's silence
Separate bug: `bot_enabled` was '0' and the Pages project had no `OPENROUTER_API_KEY`, so the function
always answered with its fixed fallback. Both fixed; they take effect on the next deployment.

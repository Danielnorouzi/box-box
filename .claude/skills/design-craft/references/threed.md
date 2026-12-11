# 3D on the web

Most 3D on the web looks like a tech demo because of a few fixable things: hard edges, flat lighting,
a default camera, and a scene that replaces the page instead of serving it.

## Should this be 3D?

- Measured on Sites of the Day: 3D galleries (pictures on a ring or helix) go with **lower** scores and
  the lowest usability in the study. The five lowest sites drew everything in a canvas and put two
  pictures at most in the page. A scene is not a substitute for content.
- Good reasons: the object is the subject, the visitor handles it, or depth explains something.
- The balance that works: a clear readable 2D interface with 3D adding depth behind it.
- HTML first. The headline, sentence and action are in the DOM on the first frame; the scene fades in
  behind them when ready. No loading gate. A still image is the fallback.

## Choosing the stack

| Need | Use |
| --- | --- |
| Flip, tilt, simple depth | CSS `perspective`, `preserve-3d` |
| One full-screen shader, image effects | OGL or raw WebGL (light, you own every line) |
| Real objects, lights, glTF | three.js |
| 3D inside a React app | React Three Fiber + drei |
| Heavy particles, compute | WebGPU with TSL, falling back to WebGL2 |

Pinned, checked on jsDelivr 2026-11-01:

```html
<script type="importmap">{ "imports": {
  "three": "https://cdn.jsdelivr.net/npm/three@0.186.0/build/three.module.js",
  "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.186.0/examples/jsm/"
}}</script>
```

For the WebGPU renderer map `three` and `three/webgpu` to `build/three.webgpu.js` and `three/tsl` to
`build/three.tsl.js`. Model APIs change between releases, so check the release you pin. OGL:
`ogl@1.0.11/src/index.js`.

## The baseline

```js
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));   // shading cost grows with the square of this
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
scene.environmentIntensity = .6;

const camera = new THREE.PerspectiveCamera(26, innerWidth / innerHeight, .1, 100);  // long lens
camera.position.set(0, 0, 9);

const timer = new THREE.Timer();
timer.connect(document);                     // freezes while the tab is hidden
renderer.setAnimationLoop(() => {
  timer.update();
  // read a progress value here; move things with timer.getDelta()
  renderer.render(scene, camera);
});

new ResizeObserver(() => {
  camera.aspect = canvas.clientWidth / canvas.clientHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
}).observe(canvas);
```

Pause it off screen with an IntersectionObserver calling `renderer.setAnimationLoop(null)`.

## What makes it look expensive

- **Bevel everything.** A perfectly sharp edge is the biggest CG tell, because real edges catch light.
  `RoundedBoxGeometry` from addons, or `ExtrudeGeometry` with `bevelEnabled`.
- **A long lens.** FOV 20 to 35 for objects. The default 75 distorts and reads as a game.
- **Lighting: environment first, then shape.** Environment for reflections, one key directional from
  above and to the side, one rim from behind to separate it from the ground. Light the shape, not the
  scene. Flat ambient is what makes things look like clay.
- **Tone mapping on purpose.** ACES is contrasty and filmic, AgX has softer highlights, Neutral keeps
  product colours true. R3F turns on ACES by default; plain three.js has none.
- **Roughness variation.** A perfectly even surface looks fake. A subtle roughness map sells it.
- **Contact, not shadow theatre.** A soft baked contact shadow beneath an object grounds it far more
  cheaply than a shadow map.
- **Colour restraint.** One material, one accent light. A rainbow of materials reads as a demo.
- **Slow, weighted motion.** Things with mass ease in and settle. Spin at a constant rate looks like a
  loading screen. Lag the object behind the pointer through a spring or `gsap.quickTo`.

## Real glass

```js
const glass = new THREE.MeshPhysicalMaterial({
  color: 0xffffff, metalness: 0, roughness: .02,
  transmission: 1, ior: 1.5, thickness: 1.2,
  dispersion: 4,                 // splits light into colour at the edges
  attenuationColor: new THREE.Color(0xe8f0ff), attenuationDistance: 4,
  specularIntensity: 1, envMapIntensity: 1.4,
});
```

- Transmission refracts what is opaque behind it, so give it something to bend: a background mesh, a
  textured plane, a photograph.
- Any transmissive material in view makes every opaque object draw a second time. Keep the scene small.
- `side: THREE.DoubleSide` shows the inner faces. Without it a solid reads as a thin sheet.
- `dispersion` above about 3 shows stair-steps; 2 is enough for clean colour fringes.
- A little `attenuationColor` adds body, but strong absorption turns glass into tinted acrylic.
- If the surface behind is `toneMapped: false`, use `NoToneMapping` so the glass matches it, or
  everything seen through the glass shifts in brightness.
- For the look in drei: `MeshTransmissionMaterial`.

**Light glass the way a product photographer does.** Glass shows its edges by reflecting what is
dark. *Bright-field:* a white surround with black cards at the sides gives dark edges on a pale
ground. *Dark-field:* a black surround with white cards gives bright edges on a dark ground. Build a
small scene of emissive boxes and cards, then `pmrem.fromScene(room, .012)`. It beats any stock HDRI
for glass. Add a fresnel pass (a second mesh, transparent, alpha from `pow(1-|n·v|, 3)`) to darken
bevels so the object's shape reads.

**Paint light into the surface.** Beams, fans, caustics and soft shadows drawn in one opaque shader
on the ground are a single draw call, need no blending order, and the glass really refracts them,
since transmission only sees opaque things. Transparent light planes would vanish through the glass.

**Choose the camera to show the shape.** A triangular prism needs its top face in view. Check the
silhouette: if it could be a pane of glass, raise the camera.

## Shader toolkit

Pass a full-screen triangle rather than a quad; it needs fewer vertices and has no diagonal seam.

```glsl
// Fresnel: edges brighter than faces, the single most useful line for glass and rim light
float fresnel = pow(1.0 - saturate(dot(normalize(vNormal), normalize(vView))), 3.0);

// Peak at the middle of a transition, back to zero at both ends
float parabola(float x, float k) { return pow(4.0 * x * (1.0 - x), k); }

// Block reveal between two textures
vec2 cell = floor(vUv * uBlocks) / uBlocks;
float m = step(texture2D(uNoise, cell).g, uProgress);

// Chromatic split on opposite channels, strongest mid-transition
float s = parabola(uProgress, 2.0) * uShift;
vec3 c = vec3(texture2D(t, uv + vec2(s, 0.)).r, texture2D(t, uv).g, texture2D(t, uv - vec2(s, 0.)).b);

// Three colours from one phase
vec3 rainbow = .5 + .5 * sin(h + vec3(0., 2.094, 4.188));
```

Prefer `mix` and `step` to branches, precompute in JS what you can, and limit texture reads.

Effects worth knowing: flowmap (pointer velocity written into an offscreen RG texture that fades,
distorting images and text), dissolve (noise threshold with `discard` and an edge band), vertex
displacement on a subdivided plane, image planes aligned to DOM rectangles so WebGL inherits layout.

Ship effects that read the page's motion: scroll speed adds rotation or displacement, hover slows
time. Keep scroll and pointer values in refs or plain objects, never reactive state.

## Scroll-driven 3D

- Keep one `progress` number per scene and read it in the render loop.
- **Selective rendering:** keep sections in an array with lengths; each frame compute which are in
  view and skip the whole render pass of any that is not, sub-passes included.
- **Transitions through render targets:** render scenes last to first, so each can receive the next
  scene's texture. Screen-space sampling reveals the next scene through any mesh; for a transition
  that feels physical, fit the camera to a surface and swap at the moment it fills the frame.
- A small render offset before a scene is visible keeps its texture ready.

## In React Three Fiber

- `useFrame` mutates through refs. `setState` inside it is the classic mistake.
- A positive `useFrame` priority makes you responsible for rendering; forget and the scene goes black.
- `<Canvas dpr={[1, 2]}>`, `frameloop="demand"` when things only change on input, with `invalidate()`.
- `PerformanceMonitor` to lower `dpr` on slow devices. `Instances` for repeats. `Detailed` for LOD.
- Things passed as props are not disposed for you.

## Performance

Measure with `renderer.info` after `render()`, and use `stats-gl` for an overlay. A hunch is not a
number.

**Frame rates lie when the browser pane is hidden:** rAF drops to 1 per second, and springs crawl.
`tabs_context` says if it is hidden. For a true GPU number, time forced renders, which works anyway:
`for 30 frames { draw(); gl.readPixels(0, 0, 1, 1, …) }` and divide. Headless Edge here uses software
rendering, so never read performance from it. Reference: a five-call glass scene at 1800×1125 took
11.9ms a frame on this PC's GTX 1650 Ti.

Render only when something changes. Keep a `dirty` flag, stop the loop when opaque sections cover the
canvas, and an idle scene then costs nothing at all.

- **Draw calls:** merge static geometry, instance repeats, `BatchedMesh` for mixed geometry, `LOD`.
- **Fill rate:** cap pixel ratio at 2. Full-screen transparent layers shade every pixel again.
- **Textures:** KTX2 stays compressed on the GPU; a 2048 PNG costs about 22MB of VRAM however small
  the file is. Size maps to how they appear.
- **Geometry:** glTF with Draco or Meshopt, processed with gltf-transform. Keep hero models under a
  few hundred KB where you can.
- **Shadows:** freeze them for static scenery with `renderer.shadowMap.autoUpdate = false`.
- **CPU:** `matrixAutoUpdate = false` on static meshes, no allocation per frame, reuse vectors.
- **Memory:** `geometry.dispose()`, textures, then `material.dispose()`. Traverse subtrees yourself.
- **Mobile:** fewer samples, lower DPR, or the still image. Lazy-load the whole 3D bundle near viewport.

## Common mistakes

- Glass with nothing behind it renders as nothing.
- glTF PBR materials render black with no environment or lights.
- Colour textures need `colorSpace = THREE.SRGBColorSpace`; data maps stay linear.
- Editing vertices without `computeBoundingSphere` culls the mesh; displacing in a shader needs
  `frustumCulled = false` on that mesh.
- A context per component. Mount one, swap content.
- Canvas above the content with pointer events on, swallowing links.
- WebGL in headless capture uses a software renderer, so judge frame rate in a real browser.

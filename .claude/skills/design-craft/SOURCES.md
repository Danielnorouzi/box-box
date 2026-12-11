# Sources

Built 2026-11-01. Star counts were read from the GitHub API that day, because listicle figures were
wrong. Everything here is rewritten in this skill's own words and merged with conflicts resolved.
Facts and numbers (curves, durations, measurements) are kept; prose and code are original. Nothing was
copied in wholesale, so this folder carries no third-party files.

## Repositories read

| Repository | Stars | Licence | What it gave |
| --- | --- | --- | --- |
| [Leonxlnx/taste-skill](https://github.com/Leonxlnx/taste-skill) | 108k | MIT | The study of 247 gallery sites and 99 Sites of the Day: tells, picture placement, motion data, critique passes. The idea that a script should deal directions |
| [pbakaus/impeccable](https://github.com/pbakaus/impeccable) | 100k | Apache-2.0 | Surface modes, the craft floor, browser surfaces, the toolkit of web capabilities |
| [emilkowalski/skills](https://github.com/emilkowalski/skills) | 53k | MIT | The best material here. Animation decisions, easing and duration, springs, gestures, performance, vocabulary, Apple's fluid-interface values |
| [Nutlope/hallmark](https://github.com/Nutlope/hallmark) | 45k | MIT | Colour postures, copy tests, section openings, scroll choreography, texture budget, page shapes |
| [greensock/gsap-skills](https://github.com/greensock/gsap-skills) | 18k | MIT | Official GSAP and ScrollTrigger practice |
| [anthropics/skills](https://github.com/anthropics/skills) | 186k | Apache-2.0 (frontend-design) | Frontend-design: the five clusters, two-pass planning, restraint. Algorithmic-art: seeded generative work |
| [CloudAI-X/threejs-skills](https://github.com/CloudAI-X/threejs-skills) | 3.9k | MIT | three.js r186 API, materials, R3F, performance |
| [jakubkrehel/make-interfaces-feel-better](https://github.com/jakubkrehel/make-interfaces-feel-better) | 3.9k | MIT | Concentric radii, optical alignment, image outlines, hit areas, icon stroke |
| [funboy322/avoid-ai-design](https://github.com/funboy322/avoid-ai-design) | 139 | MIT | Tell catalogue with sources, and what not to over-flag |
| [vercel-labs/web-interface-guidelines](https://github.com/vercel-labs/web-interface-guidelines) | 1.1k | MIT | Accessibility, forms, states, touch rules |
| [superdesigndev/superdesign-skill](https://github.com/superdesigndev/superdesign-skill) | 931 | MIT | When to generate an image at all |

Looked at and given little weight: **nextlevelbuilder/ui-ux-pro-max-skill** (144k stars) is mostly
generic mobile checklists and very large CSV style lists. **ibelick/ui-skills** duplicates the above.
Star count did not predict quality here: Emil Kowalski's repository is far better than its rank.

Not used because they cannot run here: every Node script in those repositories. This machine has no
Node, so `look.py`, `lint.py`, `deal.py` and `find_images.py` are new Python written for it.

## Articles and references

- Emil Kowalski, [Great animations](https://emilkowal.ski/ui/great-animations)
- Rauno Freiberg, [Invisible details of interaction design](https://rauno.me/craft/interaction-design)
- Codrops: [GSAP drives shader uniforms](https://tympanus.net/codrops/2026/05/06/from-shader-uniforms-to-clip-path-wipes-how-gsap-drives-my-portfolio/),
  [Shader.se's WebGPU pipeline](https://tympanus.net/codrops/2026/05/19/80s-business-tech-seamless-scene-transitions-inside-shader-ses-scroll-driven-webgpu-pipeline/),
  [Corentin Bernadou's portfolio](https://tympanus.net/codrops/2026/03/05/inside-corentin-bernadous-portfolio-swiss-inspired-layouts-webgl-geometry-and-thoughtful-motion/)
- MDN: [animation-timeline](https://developer.mozilla.org/en-US/docs/Web/CSS/animation-timeline),
  [linear()](https://developer.mozilla.org/en-US/docs/Web/CSS/easing-function/linear),
  [View Transition API](https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API)
- LogRocket, [Liquid glass with CSS and SVG](https://blog.logrocket.com/how-create-liquid-glass-effects-css-and-svg/)
- Adrian Krebs, [Scoring Show HN for AI design patterns](https://adriankrebs.ch/blog/design-slop/)
- Image realism: [Cloudinary](https://cloudinary.com/guides/image-generation/how-to-make-ai-images-look-real),
  [Luma](https://lumalabs.ai/news/realistic-ai-image-prompts), [Nightjar](https://nightjar.so/blog/prompt-patterns-realistic-ai-product-photos)

## How conflicts between sources were settled

| Disagreement | Settled as |
| --- | --- |
| Glass banned (taste-skill) against the user's love of glass | The user wins. Keep the reason: never by reflex, never with nothing behind it |
| "UI under 300ms" against "reveals of 900ms" | Two different jobs: interface motion and page motion |
| "One reveal only" against "a still page fails" | One signature plus varied entrances on Persuade pages; restraint on Operate |
| "Never ease-in" against "ease-in for exits" | Never for what someone waits on; allowed for something leaving for good, short |
| Springs everywhere against "no overshoot" | Springs yes, bounce only when a gesture carried momentum |
| "Draw the subject" against "never draw" | Draw only the subject's own things, with three levels of detail, below real pictures |
| "System font is a tell" against "default to the system font" | Operate and the user's apps: on purpose. Persuade: dealt faces |
| "No hairlines, no gradients" against the widget's edge and sheen | Those are a material, not decoration |
| Press at 0.96 against 0.97 | 0.97, within 0.95 to 0.98 |

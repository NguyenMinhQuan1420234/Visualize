# AWS Developer Associate (DVA-C03) in twelve working models

One offline page. Each of the exam's 12 tasks has a problem, a narrated animation, controls, the matching code, exam traps and two questions. All 72 skills in the guide have a short note and an AWS link.

This is a course page on the diagram engine (`src/studio/engine-c.ts`). It is not a V5 spec lesson, so the review gate and Commons publishing do not apply to it. No independent person has reviewed it.

| To change | Edit |
|---|---|
| A lab's numbers, narration, code or questions | `labs.mjs` |
| How a lab is drawn | `scene.mjs` |
| Skill notes and exam weights | `syllabus.mjs` |
| AWS pages cited | `sources.mjs` |
| What each section says aloud, and how words are pronounced | `narration.mjs` |
| Voice and subtitle timing | `voice.mjs` |
| The player, settings and layout | `app.mjs`, `page.html`, `page.css` |

Run from the repository root:

```sh
node --test examples/studio/dva-c03/*.test.mjs           # the models, against sums done by hand, and the narration
node examples/studio/dva-c03/verify-sources.mjs          # reads AWS again and finds every quotation
node examples/studio/dva-c03/build.mjs --voice           # records changed sentences, writes dist/dva-c03.html
node examples/studio/dva-c03/build.mjs --site            # writes site/index.html
node examples/studio/dva-c03/check-page.mjs              # walks every step in Chrome (needs Playwright)
```

Every section is recorded, one file for each lab in `site/voice/`. `dist/dva-c03.html` holds all of them, so it is large and works alone. `site/` is the published copy, which loads a lab's recordings when the lab opens. Settings has a switch each for voice and subtitles.

`worker.js` serves `site/` on Cloudflare Pages from one commit. To publish, push, put the commit in place of `__SHA__` and deploy it to the `dva-c03` project.

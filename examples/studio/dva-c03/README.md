# AWS Developer Associate (DVA-C03) in twelve working models

One offline page. Each of the exam's 12 tasks has a problem, a narrated animation, controls, the matching code, exam traps and two questions. All 72 skills in the guide have a short note and an AWS link.

This is a course page on the diagram engine (`src/studio/engine-c.ts`). It is not a V5 spec lesson, so the review gate and Commons publishing do not apply to it. No independent person has reviewed it.

| To change | Edit |
|---|---|
| A lab's numbers, narration, code or questions | `labs.mjs` |
| How a lab is drawn | `scene.mjs` |
| Skill notes and exam weights | `syllabus.mjs` |
| AWS pages cited | `sources.mjs` |
| The player and layout | `app.mjs`, `page.html`, `page.css` |

Run from the repository root:

```sh
node --test examples/studio/dva-c03/labs.test.mjs        # the models, against sums done by hand
node examples/studio/dva-c03/verify-sources.mjs          # reads AWS again and finds every quotation
node examples/studio/dva-c03/build.mjs --voice           # records changed sentences, writes dist/dva-c03.html
node examples/studio/dva-c03/check-page.mjs              # walks every step in Chrome (needs Playwright)
```

`site/` holds the page as published. After a change, build with `--out examples/studio/dva-c03/site/index.html`.

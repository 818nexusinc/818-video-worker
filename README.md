# 818 Digital Agency — video render worker

This private repository renders the videos made by the 818 Digital Agency website.
The website writes every video as code and starts the **Render video** workflow here (Actions tab); each run:

1. downloads the video project from the website (a signed link that expires after 6 hours),
2. renders it with **HyperFrames** (`index.html`, HTML + GSAP) or **Remotion** (`remotion/Short.jsx`, React, from `props.json`),
3. uploads the MP4 back to the website, which publishes it as usual.

The website installs and updates these files itself (Control Tower → Settings → Integrations → Video render worker → Update the worker),
so changes made here by hand are replaced at the next update.

## Edit a video by hand

- **HyperFrames Studio**: in Control Tower → Marketing → Video studio → Recent renders, press **Studio project**, open the folder in
  HyperFrames Studio (https://hyperframes.heygen.com/studio-app, or `npx hyperframes preview` in the folder), edit, zip the folder and press **Upload edit**.
- **Remotion Studio**: `npm ci && npm run studio` to change the Remotion template (`remotion/Short.jsx`).

## Run a render by hand

```bash
npm ci
JOB=12 RUN=job-12-abc ENGINE=hyperframes BUNDLE='https://…' CALLBACK='https://…' TOKEN='…' node render.mjs
```

## Licences

- HyperFrames: Apache-2.0 (free, open source).
- Remotion: free for individuals and companies of up to 3 people; larger companies need a Remotion company licence (remotion.pro).

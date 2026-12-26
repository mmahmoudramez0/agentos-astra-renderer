# agentos-astra-renderer (v3.1)

Renderer used by the ASTRA routine of Agent OS V7. Do not edit by hand; changes come only from a new Agent OS build spec.

One 3D world (CSS 3D in Remotion), one moving camera, word-by-word captions and synthesised sound design. Every visual and sound hangs on a spoken word.

- `src/timeline.ts`: beats, cues, camera path and sound events. Picture and sound both read it.
- `src/world.tsx`: camera, solid panels, depth. `src/scenes.tsx`: hook, chat, site, phone, report, proof, steps, compare, verdict, waitlist. `src/Video.tsx`: the film.
- `scripts/scenes.mjs`: the fields and limits of every scene. `scripts/sfx.mjs`: sound effects, tension bed, ducking, mix.

Faceless video: `bash scripts/setup.sh`, then `work/config.json` + `work/storyboard.json`, `node scripts/build.mjs` (Munsit voice in up to 4 takes, checked by speech-to-text), render, `node scripts/inspect.mjs`, visual review, `node scripts/finish.mjs`, `node scripts/upload.mjs <asset_id>`. Formats (`format` in the storyboard): `arc30` (25-32 s; `examples/storyboard.example.json`, `examples/storyboard.example2.json`) and `escalation` (45-55 s, three attempts, two rejected and one accepted; `examples/storyboard.escalation.example.json`).

Course clip (Ramez's real voice): `work/config.json` + `work/course_config.json` + `work/storyboard.json` (shape: `examples/storyboard.course.example.json`), `node scripts/course_build.mjs`, then the same steps. No TTS and no AI label.

Recording ingest (Stage 1C): `node scripts/course_ingest.mjs` downloads one Cohort 1 recording from Drive, keeps the audio only, uploads 10-minute MP3 segments to the private bucket `course-audio`, transcribes them with Munsit STT (word timestamps) and saves the words through the `agentos-course` Edge Function. Run it in the background (it can take longer than 10 minutes).

Env: `MUNSIT_API_KEY`. Network: `api.munsit.com`, `drive.usercontent.google.com`, the Supabase project host.

Offline self-test: `bash scripts/selftest.sh` (three faceless videos and one course clip from `examples/course_local_fixture.json`; no API key needed).

Fonts: Cairo (SIL Open Font License). Brand mark: Ramez QA Academy.

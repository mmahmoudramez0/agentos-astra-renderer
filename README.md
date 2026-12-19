# agentos-astra-renderer (v2.2)

Renderer used by the ASTRA routine of Agent OS V7. Do not edit by hand; changes come only from a new Agent OS build spec.

Faceless video: `bash scripts/setup.sh` → `work/config.json` + `work/storyboard.json` → `node scripts/build.mjs` (Munsit Saudi TTS) → render → `node scripts/inspect.mjs` → visual review (`work/visual_review.json`) → `node scripts/finish.mjs` → `node scripts/upload.mjs <asset_id>`.

Course clip (Stage 1C, Ramez's real voice): `work/config.json` + `work/course_config.json` + `work/storyboard.json` (shape: `examples/storyboard.course.example.json`) → `node scripts/course_build.mjs` → render → inspect → visual review → finish → upload. No TTS and no AI voice label; the header shows "من الكورس".

Recording ingest (Stage 1C): `node scripts/course_ingest.mjs` downloads one Cohort 1 recording from Drive, keeps the audio only, uploads 10-minute MP3 segments to the private bucket `course-audio`, transcribes them with Munsit STT (word timestamps) and saves the words through the `agentos-course` Edge Function. Run it in the background (it can take longer than 10 minutes).

Scenes (`src/scenes.tsx`): hook, login, cart, load_time, rbac, bug_report, steps, term, challenge.

Env: `MUNSIT_API_KEY`. Network: `api.munsit.com`, `drive.usercontent.google.com`, the Supabase project host.

Offline self-test: `bash scripts/selftest.sh` (one faceless video and one course clip from `examples/course_local_fixture.json`; no API key needed).

Fonts: Cairo (SIL Open Font License). Brand mark: Ramez QA Academy.

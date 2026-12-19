# agentos-astra-renderer (v2.1)

Renderer used by the ASTRA routine of Agent OS V7. Do not edit by hand; changes come only from a new Agent OS build spec.

Pipeline: `bash scripts/setup.sh` → write `work/config.json` and `work/storyboard.json` → `node scripts/build.mjs` (Munsit Saudi TTS with word timestamps) → `npx remotion render src/index.ts Video out/master.mp4 --props=work/props.json --codec=h264 --crf=18 --concurrency=2` → `node scripts/inspect.mjs` (key frames + contact sheet in `out/inspect/`, automatic safe-zone, caption-edge and motion checks) → visual review by ASTRA, written to `work/visual_review.json` → `node scripts/finish.mjs` → `node scripts/upload.mjs <asset_id>`.

Scenes (`src/scenes.tsx`): hook, login, cart, load_time, rbac, bug_report, steps, term, challenge. Field limits are enforced by `scripts/build.mjs`.

Env: `MUNSIT_API_KEY`. Network: `api.munsit.com`.

Offline self-test: `bash scripts/selftest.sh` (no API key needed; tone audio).

Fonts: Cairo (SIL Open Font License). Brand mark: Ramez QA Academy.

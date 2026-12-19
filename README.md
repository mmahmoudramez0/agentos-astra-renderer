# agentos-astra-renderer

Renderer used by the ASTRA routine of Agent OS V7. Do not edit by hand; changes come only from a new Agent OS build spec.

Pipeline: `bash scripts/setup.sh` → write `work/config.json` and `work/storyboard.json` → `node scripts/build.mjs` → `npx remotion render src/index.ts Video out/master.mp4 --props=work/props.json --codec=h264 --crf=18 --concurrency=2` → `node scripts/finish.mjs` → `node scripts/upload.mjs <asset_id>`.

Offline self-test: `bash scripts/selftest.sh` (no API key needed; tone audio).

Fonts: Cairo (SIL Open Font License). Brand mark: Ramez QA Academy.

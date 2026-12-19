#!/usr/bin/env bash
set -euo pipefail
bash scripts/setup.sh
cp examples/config.example.json work/config.json
cp examples/storyboard.example.json work/storyboard.json
node scripts/build.mjs --dry
npx remotion render src/index.ts Video out/master.mp4 --props=work/props.json --codec=h264 --crf=18 --concurrency=2
node scripts/inspect.mjs
node scripts/finish.mjs
echo "SELFTEST_OK"

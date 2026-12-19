#!/usr/bin/env bash
# Offline self-test (no API keys, no network after setup): one faceless video and one course clip.
set -euo pipefail
bash scripts/setup.sh
cp examples/config.example.json work/config.json
cp examples/storyboard.example.json work/storyboard.json
node scripts/build.mjs --dry
npx remotion render src/index.ts Video out/master.mp4 --props=work/props.json --codec=h264 --crf=18 --concurrency=2
node scripts/inspect.mjs
node scripts/finish.mjs
echo "SELFTEST_FACELESS_OK"

# Course clip from a stored transcript fixture, with tone audio in place of the recording.
FF=$(python3 -c 'import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())')
mkdir -p work/fixture out && rm -rf public/work/* out/*
cp examples/course_config.example.json work/course_config.json
cp examples/storyboard.course.example.json work/storyboard.json
cp examples/course_local_fixture.json work/local_ingest.json
node -e '
const fs = require("fs");
const li = JSON.parse(fs.readFileSync("work/local_ingest.json", "utf8"));
for (const s of li.segments) console.log(s.file + " " + s.duration_s);
' | while read -r f d; do "$FF" -nostdin -loglevel error -y -f lavfi -i "sine=frequency=180:sample_rate=48000:duration=$d" -af volume=-14dB -ac 1 -c:a libmp3lame -b:a 128k "$f"; done
node scripts/course_build.mjs --local
npx remotion render src/index.ts Video out/master.mp4 --props=work/props.json --codec=h264 --crf=18 --concurrency=2
node scripts/inspect.mjs
node scripts/finish.mjs
echo "SELFTEST_COURSE_OK"
echo "SELFTEST_OK"

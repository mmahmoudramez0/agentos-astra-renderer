#!/usr/bin/env bash
set -euo pipefail
npm install --no-audit --no-fund
npx remotion browser ensure
python3 -c "import imageio_ffmpeg" 2>/dev/null || pip install --break-system-packages imageio-ffmpeg
mkdir -p work public/work out
rm -rf public/work/* out/*
echo "SETUP_OK"

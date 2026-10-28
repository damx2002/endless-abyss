#!/usr/bin/env bash
# Lossless format conversion only: no resizing, repainting, cropping or color grading.
set -euo pipefail
for asset in starlit-ruins swordsman-idle swordsman-attack swordsman-magic skeleton-swordsman bone-knight; do
  ffmpeg -y -i "public/art/v05/${asset}.png" -c:v libwebp -lossless 1 -compression_level 6 "public/art/v05/${asset}.webp" > /tmp/endless-abyss-art-encode.log 2>&1
done

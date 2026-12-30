#!/usr/bin/env bash
# Makes the feed banner's built-in clips (DECISIONS 2026-12-27, "The feed banner becomes a video
# slider the admin manages"): an 8:3 (960×360) silent H.264 clip per landing video, the app screen
# on the right over the brand blue, plus a WebP poster from its first half second.
#
#   bash scripts/promo/banner-clips.sh        (from frontend-next/, needs ffmpeg)
#
# Sources: the landing hero previews (already cropped to the app screen) for start, owner, customer
# and selling; for try, track, kinds and safe the full 720×1280 videos, cropped to the app screen
# (576×1024 at 72,24, under which the captions are drawn) at the seconds below. When a source video
# changes, bump -v1 here, in lib/bannerSlides.ts and in a new backend migration that updates the
# built-in rows: browsers and the service worker keep the old file under its old name.
set -euo pipefail
cd "$(dirname "$0")/../../public/promo"

BG="color=c=0x2563eb:s=960x360:r=24"
PHONE="scale=-2:316:flags=lanczos,pad=iw+16:ih+16:8:8:color=0x0f172a"

clip() { # name source start seconds [crop]
  local name=$1 source=$2 start=$3 seconds=$4 crop=${5:-}
  local pre=""
  [ -n "$crop" ] && pre="crop=$crop,"
  ffmpeg -loglevel error -y -f lavfi -i "$BG" -ss "$start" -t "$seconds" -i "$source" \
    -filter_complex "[1:v]${pre}${PHONE},fps=24[p];[0:v][p]overlay=x=W-w-70:y=(H-h)/2:shortest=1" \
    -an -c:v libx264 -crf 30 -preset slow -pix_fmt yuv420p -movflags +faststart "banner-$name-960x360-v1.mp4"
  ffmpeg -loglevel error -y -ss 0.5 -i "banner-$name-960x360-v1.mp4" -frames:v 1 -q:v 82 "banner-$name-960x360-v1-poster.webp"
  echo "banner-$name-960x360-v1.mp4"
}

# The first slide: the phone from the feed banner clip (1280×480, phone at 684,29), so the title pill
# does not cover it (27 Dec 2026, migrate144). Its own dark frame, no padding needed.
website() {
  ffmpeg -loglevel error -y -f lavfi -i "$BG" -i banner-1280x480-v2.mp4 \
    -filter_complex "[1:v]crop=232:430:684:29,scale=-2:332:flags=lanczos,fps=24[p];[0:v][p]overlay=x=W-w-70:y=(H-h)/2:shortest=1" \
    -an -c:v libx264 -crf 30 -preset slow -pix_fmt yuv420p -movflags +faststart banner-website-960x360-v1.mp4
  ffmpeg -loglevel error -y -ss 0.5 -i banner-website-960x360-v1.mp4 -frames:v 1 -q:v 82 banner-website-960x360-v1-poster.webp
  echo banner-website-960x360-v1.mp4
}

website
clip start    hero-start-576x1024-v1.mp4    0 18
clip owner    hero-owner-576x1024-v1.mp4    0 18
clip customer hero-customer-576x1024-v1.mp4 0 18
clip selling  hero-selling-576x1024-v1.mp4  0 18
clip try      try-720x1280-v1.mp4           5 10 576:1024:72:24
clip track    track-720x1280-v1.mp4        20 10 576:1024:72:24
clip kinds    kinds-720x1280-v1.mp4         5 15 576:1024:72:24
clip safe     safe-720x1280-v1.mp4          5 10 576:1024:72:24

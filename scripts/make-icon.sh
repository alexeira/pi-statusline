#!/usr/bin/env bash
set -euo pipefail
svg="$1"
name="${2:-$(basename "$svg" .svg)}"
dir="$(cd "$(dirname "$0")/.." && pwd)/assets/logos"
resvg "$svg" "/tmp/$name.png" --height 64
magick "/tmp/$name.png" -strip -dither None -colors 128 -define png:compression-level=9 "PNG8:$dir/$name.png"
rm "/tmp/$name.png"

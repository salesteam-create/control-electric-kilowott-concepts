#!/usr/bin/env bash
# Usage: gen-image.sh <name> <quality> <aspect> <ref-or-dash> <prompt>
set -u
name=$1; q=$2; ar=$3; ref=$4; prompt=$5
out=assets-src/gen/$name.png
[ -f "$out" ] && { echo "skip $name"; exit 0; }
args=(generate create gpt_image_2_6 --prompt "$prompt" --aspect_ratio "$ar" --resolution 2k --quality "$q" --wait --wait-timeout 15m)
[ "$ref" != "-" ] && args+=(--image "$ref")
url=$(higgsfield "${args[@]}" 2>&1 | grep -Eo 'https://[^ ]+\.(png|jpg|jpeg|webp)' | tail -1)
if [ -n "$url" ]; then curl -sSfo "$out" "$url" && echo "ok $name"; else echo "FAIL $name"; fi

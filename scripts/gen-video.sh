#!/usr/bin/env bash
# Usage: gen-video.sh <name> <duration> <start-image> <end-image-or-dash> <prompt>
set -u
name=$1; dur=$2; start=$3; end=$4; prompt=$5
out=assets-src/video/$name.mp4
[ -f "$out" ] && { echo "skip $name"; exit 0; }
args=(generate create seedance_2_5 --mode omni_reference --start-image "$start" --prompt "$prompt" --duration "$dur" --resolution 1080p --generate_audio false --aspect_ratio 16:9 --wait --wait-timeout 30m)
[ "$end" != "-" ] && args+=(--end-image "$end")
res=$(higgsfield "${args[@]}" 2>&1)
url=$(echo "$res" | grep -Eo 'https://[^ ]+\.mp4' | tail -1)
if [ -n "$url" ]; then curl -sSfo "$out" "$url" && echo "ok $name"; else echo "FAIL $name: $(echo "$res" | tail -3)"; fi

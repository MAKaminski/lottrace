#!/usr/bin/env bash
# Turns static/videos/raw/*.webm (from scripts/record-videos.cjs) into web mp4s + poster jpgs,
# and concatenates intro + the four clips into walkthrough.mp4 with merged captions.
set -euo pipefail
cd "$(dirname "$0")/../static/videos"
CLIPS=(intro lot-to-word review-and-request dock trace-and-pack)
for c in "${CLIPS[@]}"; do
	t=$(cat "raw/$c.trim")
	ffmpeg -loglevel error -y -ss "$t" -i "raw/$c.webm" -an -c:v libx264 -preset slow -crf 26 -pix_fmt yuv420p -movflags +faststart -r 30 "$c.mp4"
	ffmpeg -loglevel error -y -ss 2.5 -i "$c.mp4" -frames:v 1 -q:v 4 "$c.jpg"
done
printf "file '../%s.mp4'\n" "${CLIPS[@]}" > raw/list.txt
ffmpeg -loglevel error -y -f concat -safe 0 -i raw/list.txt -c copy -movflags +faststart walkthrough.mp4
ffmpeg -loglevel error -y -ss 9 -i lot-to-word.mp4 -frames:v 1 -q:v 3 walkthrough.jpg  # poster: the lot screen, not the home page
# Merge captions with each clip's offset.
python3 - "${CLIPS[@]}" <<'EOF'
import subprocess, sys, re
def dur(f): return float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f]).decode())
def secs(t): h,m,s=t.split(':'); return int(h)*3600+int(m)*60+float(s)
def ts(s): return f"{int(s//3600):02d}:{int(s%3600//60):02d}:{s%60:06.3f}"
off=0; out=['WEBVTT','']; n=1
for c in sys.argv[1:]:
    for a,b,text in re.findall(r'(\d\d:\d\d:[\d.]+) --> (\d\d:\d\d:[\d.]+)\n(.+)', open(f'{c}.vtt').read()):
        out += [str(n), f"{ts(secs(a)+off)} --> {ts(secs(b)+off)}", text, '']; n+=1
    off += dur(f'{c}.mp4')
open('walkthrough.vtt','w').write('\n'.join(out))
print(f'walkthrough {off:.1f} s, {n-1} captions')
EOF
ls -la *.mp4 *.jpg

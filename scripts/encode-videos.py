"""Encode the recorded demo clips into web videos with narration.

Inputs (from scripts/record-videos.cjs and scripts/narrate.py):
  static/videos/raw/<clip>.webm, <clip>.trim   silent screen recording + seconds to trim (demo sign-in)
  static/videos/<clip>.vtt                      captions with the times each line appeared
  static/videos/narration.json                  caption text -> spoken wav
Outputs: static/videos/<clip>.mp4 (H.264 + AAC voice), <clip>.jpg poster, walkthrough.mp4/.vtt/.jpg.
Usage: python3 scripts/encode-videos.py
"""
import json, re, subprocess
from pathlib import Path

V = Path(__file__).resolve().parent.parent / 'static/videos'
CLIPS = ['intro', 'lot-to-word', 'review-and-request', 'dock', 'trace-and-pack']
NARR = json.loads((V / 'narration.json').read_text())

def run(*a): subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', *a], check=True)
def dur(f): return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(f)]).decode())
def secs(t): h, m, s = t.split(':'); return int(h) * 3600 + int(m) * 60 + float(s)
def ts(s): return f'{int(s // 3600):02d}:{int(s % 3600 // 60):02d}:{s % 60:06.3f}'
def cues(c): return [(secs(a), secs(b), t) for a, b, t in re.findall(r'(\d\d:\d\d:[\d.]+) --> (\d\d:\d\d:[\d.]+)\n(.+)', (V / f'{c}.vtt').read_text())]

for c in CLIPS:
    trim = (V / 'raw' / f'{c}.trim').read_text().strip()
    silent = V / 'raw' / f'{c}.silent.mp4'
    run('-ss', trim, '-i', str(V / 'raw' / f'{c}.webm'), '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-pix_fmt', 'yuv420p', '-r', '30', str(silent))
    vd = dur(silent)
    lines = [(s, NARR[t]['file']) for s, _, t in cues(c) if t in NARR]
    args = ['-i', str(silent)]
    for _, f in lines: args += ['-i', str(V / f)]
    parts = [f'[{i + 1}:a]aresample=48000,adelay={int(s * 1000 + 150)}:all=1[a{i}]' for i, (s, _) in enumerate(lines)]
    mix = ''.join(f'[a{i}]' for i in range(len(lines)))
    fc = ';'.join(parts) + f';{mix}amix=inputs={len(lines)}:normalize=0,apad,atrim=0:{vd:.3f},loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000[aout]'
    run(*args, '-filter_complex', fc, '-map', '0:v', '-map', '[aout]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '128k', '-ac', '1', '-ar', '48000', '-movflags', '+faststart', str(V / f'{c}.mp4'))
    run('-ss', '2.5', '-i', str(V / f'{c}.mp4'), '-frames:v', '1', '-q:v', '4', str(V / f'{c}.jpg'))
    print(f'{c}: {vd:.1f}s, {len(lines)} voice lines')

# Full walkthrough: the five clips in order, captions merged with offsets.
lst = V / 'raw' / 'list.txt'
lst.write_text(''.join(f"file '../{c}.mp4'\n" for c in CLIPS))
run('-f', 'concat', '-safe', '0', '-i', str(lst), '-c', 'copy', '-movflags', '+faststart', str(V / 'walkthrough.mp4'))
off, out, n = 0.0, ['WEBVTT', ''], 1
for c in CLIPS:
    for a, b, t in cues(c):
        out += [str(n), f'{ts(a + off)} --> {ts(b + off)}', t, '']; n += 1
    off += dur(V / f'{c}.mp4')
(V / 'walkthrough.vtt').write_text('\n'.join(out))
run('-ss', '12', '-i', str(V / 'lot-to-word.mp4'), '-frames:v', '1', '-q:v', '3', str(V / 'walkthrough.jpg'))
print(f'walkthrough: {off:.1f}s, {n - 1} captions')

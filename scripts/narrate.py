"""Generate the spoken narration for the demo videos with Kokoro (local, open-source TTS).

Reads every caption line from scripts/record-videos.cjs, speaks it, and writes:
  static/videos/raw/audio/<sha1>.wav   one file per line (gitignored)
  static/videos/narration.json         {caption text: {file, sec}} - record-videos.cjs paces each
                                       caption to its audio, encode-videos.sh lays the audio down.
Usage: <venv>/bin/python scripts/narrate.py <kokoro-dir> [voice]
  <kokoro-dir> holds model.onnx and voices.npz (onnx-community/Kokoro-82M-v1.0-ONNX).
"""
import hashlib, json, re, sys
from pathlib import Path
import soundfile as sf
from kokoro_onnx import Kokoro

ROOT = Path(__file__).resolve().parent.parent
KDIR = Path(sys.argv[1])
VOICE = sys.argv[2] if len(sys.argv) > 2 else 'af_heart'
OUT = ROOT / 'static/videos/raw/audio'
OUT.mkdir(parents=True, exist_ok=True)

src = (ROOT / 'scripts/record-videos.cjs').read_text()
block = src[src.index('const CLIPS = {'):]
lines = []
for m in re.finditer(r"'((?:[^'\\\n]|\\.){30,})'", block):
    t = m.group(1).replace("\\'", "'").replace('\\"', '"')
    if ' ' in t and t not in lines:
        lines.append(t)

SPOKEN = [
    (r'\bLottrace\b', 'Lot-trace'),
    (r'\bPenang\b', 'Puh-nang'),
    (r'\bLot 0143\b', 'Lot oh-one-four-three'),
    (r'2027-01-01', 'January first, 2027'),
    (r'\bNdFeB\b', 'neodymium'),
    (r'\bSmCo\b', 'samarium cobalt'),
    (r'\bDFARS\b', 'dee-fars'),
    (r'\bR1\b', 'R one'), (r'\bR2\b', 'R two'), (r'\bR3\b', 'R three'),
    (r'\b2 of 6\b', 'two of six'),
    (r'\bPDF\b', 'P D F'),
    (r'\bRELEASE\b', 'Release'), (r'\bHOLD\b', 'Hold'), (r'\bREJECT\b', 'Reject'),
    (r'\b0143\b', 'oh one four three'), (r'\b0156\b', 'oh one five six'), (r'\b0151\b', 'oh one five one'),
    (r'"\?"', 'question mark'),
    (r'\bUSA\b', 'U S A'),
]
def spoken(t: str) -> str:
    for a, b in SPOKEN:
        t = re.sub(a, b, t)
    return t.replace(':', ',').replace('"', '')

k = Kokoro(str(KDIR / 'model.onnx'), str(KDIR / 'voices.npz'))
manifest = {}
for t in lines:
    h = hashlib.sha1(f'{VOICE}|{spoken(t)}'.encode()).hexdigest()[:16]
    wav = OUT / f'{h}.wav'
    if not wav.exists():
        samples, sr = k.create(spoken(t), voice=VOICE, speed=1.0, lang='en-us')
        sf.write(wav, samples, sr)
    info = sf.info(wav)
    manifest[t] = {'file': f'raw/audio/{h}.wav', 'sec': round(info.frames / info.samplerate, 2)}
    print(f'{manifest[t]["sec"]:5.1f}s  {t}', file=sys.stderr)
(ROOT / 'static/videos/narration.json').write_text(json.dumps(manifest, indent=1))
print(f'{len(manifest)} lines, {sum(v["sec"] for v in manifest.values()):.0f}s of narration ({VOICE})', file=sys.stderr)

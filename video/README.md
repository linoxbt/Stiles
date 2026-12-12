# Demo video

Source for the 2:23 demo video (1080p60). The visuals are an HTML page driven by a deterministic
`seek(t)` timeline, rendered frame by frame in Chromium. The narration is Kokoro-82M (`af_heart`).
Every sound effect and the score are synthesized in `scripts/audio.py`; no sample libraries.

| File | What it does |
|---|---|
| `scripts/script.json` | Narration, one line per scene |
| `scripts/vo.py` | Generates the voice lines and their word timestamps into `vo/` |
| `scripts/plan.py` | Lays the lines on a timeline, writes `motion/plan.js` |
| `motion/index.html`, `motion/motion.js` | The scenes; animation beats are keyed to narration words |
| `scripts/shots.cjs` | Screenshots the live app into `hd/` (used as inserts and in the outro) |
| `scripts/cues.cjs` | Exports the sound cues the timeline declares to `cues.json` |
| `scripts/audio.py` | Synthesizes effects and score, mixes with the voice, masters to -14 LUFS / -1 dBTP |
| `scripts/render.cjs` | Renders frames `from`..`to` at a given fps into `frames/` |

Build (from this folder; needs Python 3.12 with `kokoro soundfile scipy pyloudnorm`, Node with
Playwright, ffmpeg, and `npm install` in `apps/web` for the fonts):

```bash
V=$PWD
node scripts/shots.cjs $V
python scripts/vo.py $V              # reads script.json
python scripts/plan.py $V
node scripts/cues.cjs $V && python scripts/audio.py $V
node scripts/render.cjs $V 0 8579 60
ffmpeg -framerate 60 -i frames/f%05d.jpg -i mix.wav -c:v libx264 -preset slow -crf 17 \
  -pix_fmt yuv420p -c:a aac -b:a 320k -movflags +faststart -shortest Stiles-demo.mp4
```

Generated files (`hd/`, `vo/`, `frames/`, `*.wav`, `*.mp4`, `plan.json`, `cues.json`) are not committed.

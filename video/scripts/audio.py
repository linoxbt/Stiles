"""Sound design, score and mix for the Stiles demo video. Everything is synthesized here."""
import json, sys
import numpy as np, soundfile as sf
from scipy import signal
import pyloudnorm as pyln

V = sys.argv[1]
SR = 48000
D = json.load(open(V + "/cues.json")); CUES, MU = D["cues"], D["music"]
END = MU["end"]; N = int(END * SR) + SR
rs = np.random.default_rng(7)

def env_adsr(n, a, d, s, r, sr=SR):
    a, d, r = int(a * sr), int(d * sr), int(r * sr); sus = max(0, n - a - d - r)
    return np.concatenate([np.linspace(0, 1, max(a, 1)), np.linspace(1, s, max(d, 1)), np.full(sus, s), np.linspace(s, 0, max(r, 1))])[:n]
def expdec(n, tau): return np.exp(-np.arange(n) / (tau * SR))
def noise(n): return rs.standard_normal(n)
def bp(x, lo, hi, o=2): return signal.sosfilt(signal.butter(o, [lo, hi], "bandpass", fs=SR, output="sos"), x)
def lp(x, f, o=2): return signal.sosfilt(signal.butter(o, f, "lowpass", fs=SR, output="sos"), x)
def hp(x, f, o=2): return signal.sosfilt(signal.butter(o, f, "highpass", fs=SR, output="sos"), x)
def sweep_sine(f0, f1, dur, curve="exp"):
    n = int(dur * SR); t = np.linspace(0, 1, n)
    f = f0 * (f1 / f0) ** t if curve == "exp" else f0 + (f1 - f0) * t
    return np.sin(2 * np.pi * np.cumsum(f) / SR)
def st(x, pan=0.0):  # mono -> stereo with constant-power pan (-1..1)
    a = (pan + 1) * np.pi / 4; return np.stack([x * np.cos(a), x * np.sin(a)], 1)
def norm(x, peak=1.0): m = np.max(np.abs(x)) + 1e-9; return x / m * peak
def tv_bandpass_noise(dur, f0, f1, q=1.6, blocks=48):
    """Noise whose band sweeps from f0 to f1, built from overlapping filtered blocks."""
    n = int(dur * SR); out = np.zeros(n); src = noise(n + SR)
    L = n // blocks * 2 + 1; win = np.hanning(L); hop = L // 2
    for i, s0 in enumerate(range(0, n, hop)):
        k = min(1, s0 / max(1, n - 1)); fc = f0 * (f1 / f0) ** k
        lo, hi = fc / (1 + 1 / q), min(SR / 2 - 100, fc * (1 + 1 / q))
        seg = bp(src[s0:s0 + L + 2000], lo, hi)[-L:]
        e = min(L, n - s0); out[s0:s0 + e] += seg[:e] * win[:e]
    return out

# ---------- reverb ----------
def make_ir(dur=2.2, damp=5000, seed=3):
    r = np.random.default_rng(seed); n = int(dur * SR); t = np.arange(n) / SR
    irl = r.standard_normal(n) * np.exp(-t / (dur / 6.5)); irr = r.standard_normal(n) * np.exp(-t / (dur / 6.5))
    irl, irr = lp(irl, damp), lp(irr, damp)
    pre = int(0.018 * SR); irl = np.concatenate([np.zeros(pre), irl]); irr = np.concatenate([np.zeros(pre), irr])
    return np.stack([irl, irr], 1) / np.sqrt(np.sum(irl ** 2))
IR_BIG, IR_ROOM = make_ir(2.6, 6000), make_ir(0.7, 7000, 9)
def reverb(x, ir, wet=0.3):
    y = np.stack([signal.fftconvolve(x[:, c], ir[:, c])[: len(x)] for c in range(2)], 1)
    return x * (1 - wet * 0.3) + y * wet

# ---------- SFX library ----------
def sfx_whoosh(dur=0.6, f0=300, f1=4000, pan0=-0.6, pan1=0.6, rev=True):
    n = int(dur * SR); x = tv_bandpass_noise(dur, f0, f1, 1.3)
    e = np.sin(np.linspace(0, np.pi, n)) ** 1.6; e *= np.linspace(0.6, 1, n)
    x = norm(x * e, 0.8); p = np.linspace(pan0, pan1, n); a = (p + 1) * np.pi / 4
    y = np.stack([x * np.cos(a), x * np.sin(a)], 1)
    return reverb(y, IR_ROOM, 0.25) if rev else y
def sfx_wipe():
    w = sfx_whoosh(0.85, 250, 6000, -0.8, 0.8); n = len(w)
    air = hp(noise(n), 6000) * np.sin(np.linspace(0, np.pi, n)) ** 3 * 0.12
    thump = sweep_sine(120, 45, 0.25) * expdec(int(0.25 * SR), 0.06) * 0.5
    y = w + st(air); s = int(0.62 * SR); y[s:s + len(thump)] += st(thump)[: max(0, min(len(thump), n - s))]
    return y
def sfx_pop(f0=700, f1=280, dur=0.09, click=0.5):
    n = int(dur * SR); x = sweep_sine(f0, f1, dur) * expdec(n, dur / 4)
    c = hp(noise(int(0.004 * SR)), 2000) * click * np.linspace(1, 0, int(0.004 * SR)); x[: len(c)] += c
    return reverb(st(norm(x, 0.8)), IR_ROOM, 0.18)
def sfx_tick(f=3200, dur=0.035, amp=0.6):
    n = int(dur * SR); x = np.sin(2 * np.pi * f * np.arange(n) / SR) * expdec(n, 0.008) * 0.5
    c = hp(noise(int(0.003 * SR)), 3000) * np.linspace(1, 0, int(0.003 * SR)); x[: len(c)] += c
    return st(x * amp)
def sfx_blip(pitch=1.0):
    n = int(0.09 * SR); t = np.arange(n) / SR; f = 1320 * pitch
    x = (np.sin(2 * np.pi * f * t) + 0.25 * np.sin(4 * np.pi * f * t)) * expdec(n, 0.022) * env_adsr(n, 0.002, 0.01, 1, 0.01)
    return reverb(st(x * 0.6, rs.uniform(-0.3, 0.3)), IR_ROOM, 0.15)
def sfx_key():
    n = int(0.045 * SR); c = bp(noise(n), 1800, 6500) * expdec(n, 0.004 + rs.uniform(0, 0.003))
    th = np.sin(2 * np.pi * rs.uniform(140, 190) * np.arange(n) / SR) * expdec(n, 0.01) * 0.4
    return st((c * 0.7 + th) * rs.uniform(0.7, 1.0), rs.uniform(-0.25, 0.25))
def sfx_click_hard():
    n = int(0.12 * SR); c = hp(noise(n), 1500) * expdec(n, 0.006)
    body = sweep_sine(220, 90, 0.12) * expdec(n, 0.03)
    return reverb(st(norm(c * 0.8 + body, 0.95)), IR_ROOM, 0.2)
def sfx_impact_big():
    dur = 2.6; n = int(dur * SR)
    boom = sweep_sine(62, 30, dur) * expdec(n, 0.55)
    crack = lp(noise(n), 2500) * expdec(n, 0.07)
    body = bp(noise(n), 80, 400) * expdec(n, 0.25)
    metal = sum(np.sin(2 * np.pi * f * np.arange(n) / SR) * expdec(n, 0.5) for f in (523, 788, 1243)) * 0.04
    x = np.tanh(1.6 * (boom * 1.0 + crack * 0.55 + body * 0.5)) + metal
    return reverb(st(norm(x, 0.95)), IR_BIG, 0.35)
def sfx_sub_drop(): n = int(1.8 * SR); return st(sweep_sine(95, 28, 1.8) * expdec(n, 0.6) * 0.9)
def sfx_riser(length=2.6):
    n = int(length * SR); k = np.linspace(0, 1, n)
    nz = tv_bandpass_noise(length, 300, 9000, 1.2) * (k ** 2.2)
    tone = sum(sweep_sine(110 * m * (1 + d), 440 * m * (1 + d), length) for m in (1, 1.5) for d in (-0.006, 0.006)) / 4 * k ** 3
    tone = lp(tone, 3500)
    x = norm(nz, 0.6) + tone * 0.35
    y = np.stack([x * (0.9 + 0.1 * np.sin(k * 40)), x * (0.9 + 0.1 * np.cos(k * 40))], 1)
    return reverb(y, IR_BIG, 0.2)
def sfx_shimmer():
    n = int(2.4 * SR); t = np.arange(n) / SR
    x = sum(np.sin(2 * np.pi * f * (1 + rs.uniform(-.002, .002)) * t + rs.uniform(0, 6)) * expdec(n, rs.uniform(0.4, 1.0))
            for f in (1760, 2217, 2637, 3520, 4434, 5274)) / 6
    x *= env_adsr(n, 0.02, 0.2, 0.7, 1.5)
    return reverb(st(x * 0.7, 0.1), IR_BIG, 0.6)
def sfx_swoosh_draw():
    w = sfx_whoosh(0.7, 2500, 9000, -0.3, 0.4); n = len(w)
    g = sweep_sine(900, 1800, 0.7) * np.sin(np.linspace(0, np.pi, n)) ** 2 * 0.06
    return w * 0.7 + st(g)
def sfx_scribble():
    n = int(0.55 * SR); x = bp(noise(n), 2500, 7000)
    m = (np.sin(np.linspace(0, 2 * np.pi * 9, n)) > 0.1).astype(float); m = lp(m, 60)
    return st(x * m * np.hanning(n) * 0.5, 0.15)
def sfx_paper():
    n = int(0.4 * SR); x = bp(noise(n), 800, 5000) * env_adsr(n, 0.01, 0.1, 0.4, 0.25)
    return reverb(st(x * 0.6, -0.1), IR_ROOM, 0.2)
def sfx_stamp():
    n = int(0.9 * SR); thud = sweep_sine(85, 42, 0.9) * expdec(n, 0.09)
    slap = bp(noise(n), 900, 3500) * expdec(n, 0.018)
    x = np.tanh(2 * (thud + slap * 0.7))
    return reverb(st(norm(x, 0.95)), IR_ROOM, 0.35)
def sfx_thud(): n = int(0.5 * SR); return st(np.tanh(2 * sweep_sine(70, 40, 0.5) * expdec(n, 0.08)) * 0.8)
def sfx_tape_slow():
    w = sfx_whoosh(1.6, 1800, 250, 0.4, -0.4); return w * 0.6
def sfx_chime(pitch=1.0):
    n = int(1.6 * SR); t = np.arange(n) / SR; f = 1046.5 * pitch
    x = (np.sin(2 * np.pi * f * t) * expdec(n, 0.5) + 0.35 * np.sin(2 * np.pi * f * 2.76 * t) * expdec(n, 0.12)
         + 0.15 * np.sin(2 * np.pi * f * 5.4 * t) * expdec(n, 0.05)) * env_adsr(n, 0.002, 0.05, 1, 0.3)
    return reverb(st(x * 0.5, rs.uniform(-0.4, 0.4)), IR_BIG, 0.4)
def sfx_success():
    out = np.zeros((int(2.6 * SR), 2))
    for i, f in enumerate((659.3, 987.8, 1318.5)):
        c = sfx_chime(f / 1046.5); s = int(i * 0.07 * SR); out[s:s + len(c)] += c[: len(out) - s]
    n = len(out); t = np.arange(n) / SR
    pad = sum(np.sin(2 * np.pi * f * t) for f in (329.6, 493.9, 659.3)) / 3 * env_adsr(n, 0.15, 0.3, 0.5, 1.6) * 0.25
    return out + reverb(st(pad), IR_BIG, 0.5)
def sfx_error():
    out = np.zeros(int(0.5 * SR))
    for i, f in enumerate((220, 174.6)):
        n = int(0.16 * SR); t = np.arange(n) / SR; x = signal.square(2 * np.pi * f * t, 0.4) * env_adsr(n, 0.003, 0.03, 0.7, 0.05)
        s = int(i * 0.17 * SR); out[s:s + n] += lp(x, 2200) * 0.45
    return reverb(st(out), IR_ROOM, 0.2)
def sfx_alarm():
    out = np.zeros(int(1.0 * SR))
    for i in range(3):
        n = int(0.13 * SR); t = np.arange(n) / SR; f = 880 if i % 2 == 0 else 740
        s = int(i * 0.17 * SR); out[s:s + n] += lp(signal.sawtooth(2 * np.pi * f * t), 3000) * env_adsr(n, 0.003, 0.02, 0.8, 0.04) * 0.3
    return reverb(st(out), IR_BIG, 0.3)
def sfx_glitch(dur=0.55, amp=1.0):
    n = int(dur * SR); out = np.zeros(n); i = 0
    while i < n:
        L = int(rs.uniform(0.012, 0.06) * SR); L = min(L, n - i); k = rs.integers(0, 4)
        if k == 0: seg = np.sign(noise(L)) * 0.5
        elif k == 1: seg = signal.square(2 * np.pi * rs.uniform(80, 1600) * np.arange(L) / SR) * 0.4
        elif k == 2: seg = np.repeat(noise(L // 40 + 1), 40)[:L] * 0.6  # sample-and-hold
        else: seg = np.zeros(L)
        out[i:i + L] = seg * rs.uniform(0.5, 1.0); i += L
    out = lp(out, 9000) * np.linspace(1, 0.4, n)
    y = np.stack([out, np.roll(out, 90)], 1)
    return y * amp
def sfx_warn():
    n = int(0.7 * SR); t = np.arange(n) / SR
    x = sweep_sine(466, 370, 0.7) * env_adsr(n, 0.01, 0.1, 0.6, 0.4) * (0.75 + 0.25 * np.sin(2 * np.pi * 9 * t))
    return reverb(st(x * 0.5), IR_BIG, 0.3)
def sfx_lock_in():
    out = np.zeros(int(0.6 * SR))
    for s in (0, int(0.045 * SR)):
        c = sfx_click_hard()[:, 0]; out[s:s + len(c)] += c[: len(out) - s] * 0.8
    n = len(out); t = np.arange(n) / SR; ring = np.sin(2 * np.pi * 2350 * t) * expdec(n, 0.12) * 0.08
    return reverb(st(out + ring), IR_ROOM, 0.25)
def sfx_ui_confirm():
    out = np.zeros(int(0.5 * SR))
    for i, f in enumerate((1046.5, 1568)):
        n = int(0.16 * SR); t = np.arange(n) / SR; x = np.sin(2 * np.pi * f * t) * expdec(n, 0.05)
        s = int(i * 0.08 * SR); out[s:s + n] += x * 0.5
    return reverb(st(out), IR_ROOM, 0.3)
def sfx_coin():
    n = int(0.9 * SR); t = np.arange(n) / SR
    x = sum(np.sin(2 * np.pi * f * t) * expdec(n, d) for f, d in ((2093, 0.25), (3136, 0.18), (4186, 0.1))) / 3
    return reverb(st(x * 0.5, -0.3), IR_ROOM, 0.3)
def sfx_fly(length=1.0):
    w = sfx_whoosh(max(0.4, length), 400, 5000, -0.8, 0.8); n = len(w)
    g = sweep_sine(700, 1400, n / SR) * np.sin(np.linspace(0, np.pi, n)) ** 2 * 0.08
    return w * 0.8 + st(g)
def sfx_scan(length=2.0):
    n = int(length * SR); t = np.arange(n) / SR
    tone = np.sin(2 * np.pi * (1800 + 400 * t / length) * t + 3 * np.sin(2 * np.pi * 6 * t)) * 0.12
    nz = tv_bandpass_noise(length, 1500, 6000, 3) * 0.35
    e = env_adsr(n, 0.1, 0.1, 0.9, 0.3)
    p = np.linspace(-0.8, 0.8, n); a = (p + 1) * np.pi / 4; x = (tone + nz) * e
    return reverb(np.stack([x * np.cos(a), x * np.sin(a)], 1), IR_ROOM, 0.3)
def sfx_clock(i=[0]):
    i[0] += 1; return sfx_tick(2400 if i[0] % 2 else 1800, 0.05, 0.7)
def sfx_hit_soft():
    n = int(1.4 * SR); x = sweep_sine(90, 45, 1.4) * expdec(n, 0.25) + lp(noise(n), 1200) * expdec(n, 0.04) * 0.4
    return reverb(st(norm(np.tanh(1.5 * x), 0.7)), IR_BIG, 0.4)
def sfx_drone_in():
    n = int(4.0 * SR); x = lp(noise(n), 400) * env_adsr(n, 2.5, 0.5, 0.6, 1.0)
    return reverb(st(norm(x, 0.35)), IR_BIG, 0.5)
def sfx_tail():
    n = int(2.6 * SR); x = lp(noise(n), 1500) * expdec(n, 0.7) * env_adsr(n, 0.05, 0.1, 1, 0.5)
    return reverb(st(norm(x, 0.3)), IR_BIG, 0.7)

LIB = {
    "whoosh_s": lambda c: sfx_whoosh(0.5, 400, 5000, -0.5, 0.5), "whoosh_m": lambda c: sfx_whoosh(0.85, 250, 6000, -0.7, 0.7),
    "whoosh_rev": lambda c: sfx_whoosh(0.6, 4000, 400, 0.5, -0.5), "wipe": lambda c: sfx_wipe(),
    "pop": lambda c: sfx_pop(700 * c.get("pitch", 1), 300 * c.get("pitch", 1)), "pop_low": lambda c: sfx_pop(420, 160, 0.12),
    "tick": lambda c: sfx_tick(), "tick_soft": lambda c: sfx_tick(2600, 0.03, 0.4), "blip": lambda c: sfx_blip(c.get("pitch", 1)),
    "key": lambda c: sfx_key(), "click_hard": lambda c: sfx_click_hard(), "impact_big": lambda c: sfx_impact_big(),
    "sub_drop": lambda c: sfx_sub_drop(), "riser": lambda c: sfx_riser(c.get("len", 2.6)), "riser_short": lambda c: sfx_riser(c.get("len", 0.6)),
    "shimmer": lambda c: sfx_shimmer(), "swoosh_draw": lambda c: sfx_swoosh_draw(), "scribble": lambda c: sfx_scribble(),
    "paper": lambda c: sfx_paper(), "stamp": lambda c: sfx_stamp(), "thud": lambda c: sfx_thud(), "tape_slow": lambda c: sfx_tape_slow(),
    "chime": lambda c: sfx_chime(c.get("pitch", 1)), "success": lambda c: sfx_success(), "error": lambda c: sfx_error(),
    "alarm": lambda c: sfx_alarm(), "glitch": lambda c: sfx_glitch(0.6), "glitch_soft": lambda c: sfx_glitch(0.3, 0.6),
    "warn": lambda c: sfx_warn(), "lock_in": lambda c: sfx_lock_in(), "ui_confirm": lambda c: sfx_ui_confirm(), "coin": lambda c: sfx_coin(),
    "fly": lambda c: sfx_fly(c.get("len", 1)), "scan": lambda c: sfx_scan(c.get("len", 2)), "clock": lambda c: sfx_clock(),
    "hit_soft": lambda c: sfx_hit_soft(), "drone_in": lambda c: sfx_drone_in(), "tail": lambda c: sfx_tail(),
}
# riser cues end on their target: start them `len` early is already handled in the cue time.
SFXB = np.zeros((N, 2))
for c in CUES:
    y = LIB[c["s"]](c); y = y / (np.max(np.abs(y)) + 1e-9) * c["g"]; s = int(c["t"] * SR)
    if s < 0: y = y[-s:]; s = 0
    e = min(N, s + len(y)); SFXB[s:e] += y[: e - s]
print("sfx done", flush=True)

# ---------- score ----------
BPM = 100; BEAT = 60 / BPM; BAR = 4 * BEAT
def midi(m): return 440 * 2 ** ((m - 69) / 12)
def saw_band(f, n, harm=None):
    t = np.arange(n) / SR; H = harm or max(1, min(24, int(9000 / f)))
    return sum(np.sin(2 * np.pi * f * k * t) / k for k in range(1, H + 1)) * 0.6
MUS = {k: np.zeros((N, 2)) for k in ("pad", "bass", "pluck", "kick", "hat", "clap", "fx")}
def add(bus, t, y):
    s = int(t * SR); e = min(N, s + len(y));
    if e > s: MUS[bus][s:e] += y[: e - s]
DARK = [[50, 57, 60, 65, 69], [46, 53, 57, 62, 65], [43, 50, 55, 58, 62], [45, 52, 57, 61, 64]]  # Dm9, Bbmaj7, Gm, A
BRIGHT = [[41, 48, 57, 60, 64], [48, 55, 59, 62, 67], [50, 57, 60, 65, 69], [46, 53, 57, 62, 65]]  # Fmaj7, C, Dm, Bb
def pad_chord(t, notes, dur, amp, cutoff=1400):
    n = int((dur + 1.2) * SR); y = np.zeros(n)
    for m in notes:
        for det in (-0.004, 0.0035):
            y += saw_band(midi(m + 12) * (1 + det), n, 10)
    y = lp(y, cutoff, 2) * env_adsr(n, 0.8, 0.4, 0.8, 1.2) * amp / len(notes)
    add("pad", t, np.stack([y, np.roll(y, 220)], 1))
def kick(t, amp=1.0):
    n = int(0.42 * SR); x = sweep_sine(150, 44, 0.42) * expdec(n, 0.11); c = hp(noise(240), 3000) * np.linspace(1, 0, 240) * 0.4; x[:240] += c
    add("kick", t, st(np.tanh(1.4 * x) * amp))
def hat(t, amp=0.25, op=False):
    n = int((0.25 if op else 0.05) * SR); x = hp(noise(n), 7500) * expdec(n, 0.07 if op else 0.012)
    add("hat", t, st(x * amp, rs.uniform(-0.35, 0.35)))
def clap(t, amp=0.5):
    n = int(0.3 * SR); x = np.zeros(n)
    for d in (0, 0.011, 0.022): s = int(d * SR); m = n - s; x[s:] += bp(noise(m), 900, 2600) * expdec(m, 0.03)
    add("clap", t, reverb(st(x * amp), IR_ROOM, 0.3))
def bass(t, m, dur, amp=0.5):
    n = int(dur * SR); x = (np.sin(2 * np.pi * midi(m) * np.arange(n) / SR) + 0.25 * lp(saw_band(midi(m), n, 8), 600)) * env_adsr(n, 0.01, 0.1, 0.8, 0.08)
    add("bass", t, st(x * amp))
def pluck(t, m, amp=0.18, pan=0.0):
    n = int(0.6 * SR); x = lp(saw_band(midi(m), n, 14), 2600) * expdec(n, 0.12) * env_adsr(n, 0.002, 0.05, 1, 0.1)
    y = st(x * amp, pan); add("pluck", t, y); add("pluck", t + BEAT * 0.75, y * 0.35 * np.array([0.2, 1])); add("pluck", t + BEAT * 1.5, y * 0.15 * np.array([1, 0.2]))
def heartbeat(t, amp=0.6):
    for d, a in ((0, 1), (0.22, 0.7)):
        n = int(0.3 * SR); add("kick", t + d, st(lp(sweep_sine(70, 38, 0.3) * expdec(n, 0.07), 300) * amp * a))

S_ = MU["sting"]; A_ = MU["attack"]; T0 = MU["tension0"]; RV = MU["resolve"]; O_ = MU["outro"]
# 1) intro: dark pad, quiet pulse from 9 s
t = 0.4
while t < S_ - 0.3:
    ch = DARK[int((t - 0.4) / (2 * BAR)) % 4]; pad_chord(t, ch, min(2 * BAR, S_ - t), 0.55, 700 + 900 * min(1, t / S_)); t += 2 * BAR
b = 9.0
while b < S_ - 0.4:
    i = int(round((b - 9.0) / (BEAT / 2))); ch = DARK[int((b - 0.4) / (2 * BAR)) % 4]
    pluck(b, ch[1 + i % 4] + 12, 0.05 + 0.08 * (b - 9) / (S_ - 9), (-0.4, 0.4)[i % 2]); b += BEAT / 2
# 2) main groove from the sting to the tension section
def groove(t0, t1, prog, energy=1.0, plucks=True, drums=True):
    bar = 0; t = t0
    while t < t1 - 0.05:
        ch = prog[(bar // 2) % 4]
        if bar % 2 == 0: pad_chord(t, ch, min(2 * BAR, t1 - t), 0.45 * energy, 1600)
        for q in range(4):
            tb = t + q * BEAT
            if tb >= t1: break
            if drums: kick(tb, 0.85 * energy)
            if drums and q in (1, 3): clap(tb, 0.32 * energy)
            for e in range(2):
                th = tb + e * BEAT / 2
                if drums and th < t1: hat(th + BEAT / 4, 0.12 * energy, op=(q == 3 and e == 1))
            bass(tb, ch[0] - 12, BEAT * 0.9, 0.42 * energy);
            if plucks:
                for s in range(2):
                    tp = tb + s * BEAT / 2
                    if tp < t1: pluck(tp, ch[1 + (q * 2 + s) % 4] + 12, 0.11 * energy, (-0.5, 0.5)[s])
        t += BAR; bar += 1
groove(S_, T0, DARK, 0.9)
# 3) tension: kick and ticks only, rising
t = T0
while t < A_ - 0.6:
    kick(t, 0.6 + 0.3 * (t - T0) / (A_ - T0)); hat(t + BEAT / 2, 0.14); hat(t + BEAT / 4, 0.08); hat(t + 3 * BEAT / 4, 0.08); t += BEAT
pad_chord(T0, [45, 52, 57, 58, 64], A_ - T0, 0.5, 900)
# 4) attack aftermath: heartbeat over a low drone until the resolve
add("fx", A_ + 0.4, reverb(st(lp(noise(int((RV - A_ - 0.4) * SR)), 180) * env_adsr(int((RV - A_ - 0.4) * SR), 1.2, 0.5, 0.8, 1.5) * 0.5), IR_BIG, 0.3))
t = A_ + 1.0
while t < MU["voStarts"]["s06"] - 0.5:
    heartbeat(t, 0.55); t += 1.0
groove(MU["voStarts"]["s06"] - 0.5, RV - 0.05, [[43, 50, 55, 58, 62], [50, 57, 60, 65, 69], [46, 53, 58, 62, 65], [45, 52, 57, 61, 64]], 0.65, plucks=False)
# 5) resolve: bright groove through the rest
groove(RV, O_ - 0.4, BRIGHT, 1.0)
# 6) outro: big chord ring
pad_chord(O_, [41, 48, 57, 60, 64, 69], END - O_, 0.75, 2200)
bass(O_, 29, 4.0, 0.5)
for i, m in enumerate((65, 69, 72, 76, 77, 81)): pluck(O_ + 0.4 + i * BEAT / 2, m, 0.09, (-0.5, 0.5)[i % 2])
print("score done", flush=True)

# sidechain on the kick, then sum the music bus
kick_env = np.abs(MUS["kick"][:, 0]); kick_env = signal.lfilter([1], [1, -0.9995], kick_env); kick_env = kick_env / (kick_env.max() + 1e-9)
duck_k = 1 - 0.45 * np.clip(kick_env * 3, 0, 1)
music = (MUS["pad"] + MUS["pluck"] * 1.0 + MUS["fx"]) * duck_k[:, None] + MUS["bass"] * duck_k[:, None] * 0.7 + MUS["kick"] * 0.8 + MUS["hat"] + MUS["clap"]
music = reverb(music, IR_BIG, 0.18)
music = hp(music, 30)
# fades: hard gap right at the attack, gentle fade at the end
g = np.ones(N); a = int(A_ * SR); g[a - int(0.05 * SR): a] = np.linspace(1, 0.0, int(0.05 * SR)); g[a: a + int(0.45 * SR)] = 0; g[a + int(0.45 * SR): a + int(1.6 * SR)] = np.linspace(0, 1, int(1.6 * SR) - int(0.45 * SR))
e0 = int((END - 3.5) * SR); g[e0:] *= np.linspace(1, 0, N - e0) ** 1.5
music *= g[:, None]

# ---------- voice ----------
VO = np.zeros((N, 2))
for k, t0 in MU["voStarts"].items():
    if k == "STING": continue
    x, sr = sf.read(f"{V}/vo/{k}.wav"); x = signal.resample_poly(x, 2, 1)
    x = hp(x, 85); x = x + 0.18 * bp(x, 3000, 6500)  # presence lift
    s = int(t0 * SR); VO[s:s + len(x)] += st(x)
# gentle compression
envv = np.abs(VO[:, 0]); envv = signal.lfilter([0.01], [1, -0.99], envv)
gr = np.where(envv > 0.08, (0.08 / (envv + 1e-9)) ** 0.35, 1.0); VO *= gr[:, None]
VO = reverb(VO, IR_ROOM, 0.06)
# duck music and quiet SFX under the voice
venv = np.abs(VO[:, 0]); venv = signal.lfilter([1 - 0.9993], [1, -0.9993], venv); venv = venv / (venv.max() + 1e-9)
duck = 1 - 0.72 * np.clip(venv * 6, 0, 1)

def lufs(x): return pyln.Meter(SR).integrated_loudness(x)
voL = VO / (10 ** ((lufs(VO) - (-16)) / 20))
mus = music / (10 ** ((lufs(music) - (-19)) / 20)) * duck[:, None]
sfxb = np.tanh(SFXB * 0.9) * 0.5
mix = voL + mus * 1.0 + sfxb * (1 - 0.3 * (1 - duck))[:, None]
mix = hp(mix, 25)
# master: loudness to -14 LUFS, then a lookahead peak limiter at -1 dBTP (4x oversampled detection)
mix = mix / (10 ** ((lufs(mix) - (-14)) / 20))
os_ = signal.resample_poly(mix, 4, 1); pk = np.max(np.abs(os_), 1); pk = pk.reshape(-1, 4).max(1)[:len(mix)]
ceil = 10 ** (-1.2 / 20); need = np.minimum(1, ceil / (pk + 1e-9))
from scipy.ndimage import minimum_filter1d, uniform_filter1d
L_ = int(0.004 * SR); gsm = uniform_filter1d(minimum_filter1d(need, 2 * L_ + 1), 2 * L_ + 1)
gsm = np.minimum(gsm, need)
mix = mix * gsm[:, None]
print("LUFS", round(lufs(mix), 2), "peak dB", round(20 * np.log10(np.max(np.abs(signal.resample_poly(mix, 4, 1))) + 1e-9), 2))
sf.write(V + "/mix.wav", mix[: int(END * SR)].astype(np.float32), SR, subtype="PCM_24")
for nm, x in (("stem_vo", voL), ("stem_music", mus), ("stem_sfx", sfxb)):
    sf.write(f"{V}/{nm}.wav", x[: int(END * SR)].astype(np.float32), SR, subtype="PCM_24")
print("written")

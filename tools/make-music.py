"""Makes Barrowtakers' music and barrow ambience (M6, issue #80) into content/sounds/.

Stand-ins, synthesised here: the shortlist's tracks (Kevin MacLeod and
Alexander Nakarada, CC BY 4.0) could not be fetched from where this was
built. Each file can be swapped for a licensed track under the same name
(and a CREDITS.md line); the JSON next to it stays.

  music_marrowby   fiddle and pipe, a jig in D dorian, the pipe a little sharp (cheerful but off-key)
  music_downs      wind and a slow pipe
  music_barrow_a/b sparse drones, two variants, under the ambience
  music_laying     a choir resolving to silence (played once, when Saelred is laid)
  amb_sleeping     drips and wind              (a barrow at Sleeping)
  amb_stirring     ... and whispers            (Stirring)
  amb_waking       ... more whispers, lower    (Waking)
  amb_risen        ... and knocking            (Risen)
  amb_wrath        ... and a choir drone       (Wrath)

Needs numpy and ffmpeg. Run: python3 tools/make-music.py
"""
import os
import subprocess
import tempfile
import wave
import numpy as np

HERE = os.path.dirname(__file__)
OUT = os.path.join(HERE, "..", "content", "sounds")
SR = 22050
rng = np.random.default_rng(7)


def tt(sec):
    return np.arange(int(sec * SR)) / SR


def env(n, a, r):
    e = np.ones(n)
    ai, ri = min(n, int(a * SR)), min(n, int(r * SR))
    if ai:
        e[:ai] = np.linspace(0, 1, ai)
    if ri:
        e[n - ri :] *= np.linspace(1, 0, ri)
    return e


def band(x, lo, hi):
    f = np.fft.rfftfreq(len(x), 1 / SR)
    X = np.fft.rfft(x)
    m = (f >= lo) & (f <= hi)
    m = np.convolve(m.astype(float), np.ones(64) / 64, mode="same")
    return np.fft.irfft(X * m, len(x))


def formants(x, peaks, width=0.1):
    f = np.fft.rfftfreq(len(x), 1 / SR)
    X = np.fft.rfft(x)
    m = sum(np.exp(-(((f - p) / (p * width)) ** 2)) * g for p, g in peaks)
    return np.fft.irfft(X * m, len(x))


def saw(phase):
    return 2 * (phase % 1) - 1


def phase_of(freq, n, vib_rate=0.0, vib_depth=0.0):
    t = np.arange(n) / SR
    f = freq * (1 + vib_depth * np.sin(2 * np.pi * vib_rate * t))
    return np.cumsum(f) / SR


def fiddle(freq, sec):
    n = int(sec * SR)
    x = saw(phase_of(freq, n, 5.5, 0.004)) + 0.5 * saw(phase_of(freq * 1.002, n, 5.0, 0.004))
    x = band(x, 180, 3500)
    return x * env(n, 0.04, min(0.12, sec / 3))


def pipe(freq, sec, breath=0.08):
    n = int(sec * SR)
    p = phase_of(freq, n, 4.5, 0.003)
    x = np.sin(2 * np.pi * p) + 0.25 * np.sin(2 * np.pi * 3 * p) + 0.1 * np.sin(2 * np.pi * 2 * p)
    x += band(rng.standard_normal(n), 1500, 6000) * breath
    return x * env(n, 0.05, min(0.15, sec / 3))


def drone(freq, sec):
    n = int(sec * SR)
    x = saw(phase_of(freq, n)) + saw(phase_of(freq * 1.004, n)) + 0.6 * saw(phase_of(freq * 1.5, n))
    return band(x, 30, 500)


def choir(freqs, sec, vowel=(800, 1150, 2900)):
    n = int(sec * SR)
    x = np.zeros(n)
    for f in freqs:
        for d in (0.997, 1.0, 1.004):  # a few voices per note
            x += saw(phase_of(f * d, n, 5.0, 0.006))
    return formants(x, [(vowel[0], 1), (vowel[1], 0.6), (vowel[2], 0.25)])


def place(track, x, at):
    s = int(at * SR)
    e = min(len(track), s + len(x))
    track[s:e] += x[: e - s]


def loopable(x, fade=1.5):
    """Folds the tail into the head so the loop has no seam."""
    f = int(fade * SR)
    out = x[: len(x) - f].copy()
    out[:f] = out[:f] * np.linspace(0, 1, f) + x[len(x) - f :] * np.linspace(1, 0, f)
    return out


def save(name, x, peak=0.8, q="2"):
    x = x / (np.abs(x).max() + 1e-9) * peak
    with tempfile.NamedTemporaryFile(suffix=".wav") as f:
        with wave.open(f.name, "w") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(SR)
            w.writeframes((x * 32767).astype(np.int16).tobytes())
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", f.name, "-c:a", "libvorbis", "-q:a", q, os.path.join(OUT, name + ".ogg")], check=True)
    print(f"{name}: {len(x) / SR:.1f} s")


# D dorian, degree 0 = D4.
def note(deg, base=293.66):
    steps = [0, 2, 3, 5, 7, 9, 10]
    octave, d = divmod(deg, 7)
    return base * 2 ** ((steps[d] + 12 * octave) / 12)


def marrowby():
    e = 60 / (112 * 3)  # an eighth in 6/8 at 112 dotted-crotchets a minute
    # A jig: (degree, eighths); 16 bars, A part twice then B part twice.
    a = [(0, 2), (2, 1), (4, 2), (2, 1), (3, 2), (1, 1), (3, 2), (5, 1), (4, 2), (2, 1), (4, 1), (5, 1), (4, 1), (3, 3), (1, 3),
         (0, 2), (2, 1), (4, 2), (7, 1), (6, 2), (4, 1), (5, 2), (3, 1), (4, 1), (2, 1), (0, 1), (1, 2), (-1, 1), (0, 6)]
    b = [(7, 2), (6, 1), (7, 2), (4, 1), (5, 2), (4, 1), (3, 2), (5, 1), (4, 2), (2, 1), (4, 2), (7, 1), (6, 3), (5, 3),
         (7, 2), (6, 1), (5, 2), (4, 1), (3, 2), (2, 1), (1, 2), (3, 1), (2, 1), (1, 1), (-1, 1), (0, 2), (1, 1), (0, 6)]
    tune = a + a + b + b
    total = sum(d for _, d in tune) * e
    track = np.zeros(int((total + 2) * SR))
    t = 0.0
    for i, (deg, d) in enumerate(tune):
        place(track, fiddle(note(deg), d * e * 0.95) * 0.5, t)
        if i % 2 == 0 or d >= 3:  # the pipe doubles every other note an octave up, 25 cents sharp
            place(track, pipe(note(deg + 7) * 2 ** (25 / 1200), d * e * 0.9, breath=0.05) * 0.22, t)
        t += d * e
    # A bodhran-ish pulse on each dotted crotchet, and a drone on D and A.
    beat = 3 * e
    for k in range(int(total / beat)):
        n = int(0.25 * SR)
        thump = np.sin(2 * np.pi * (70 * np.arange(n) / SR)) * np.exp(-np.arange(n) / (0.06 * SR))
        place(track, thump * (0.5 if k % 2 == 0 else 0.3), k * beat)
    place(track, drone(note(-7) / 2, total) * 0.05, 0)
    return loopable(track[: int((total + 1.5) * SR)])


def downs():
    sec = 64.0
    n = int(sec * SR)
    t = np.arange(n) / SR
    wind = band(rng.standard_normal(n), 150, 1200) * (0.45 + 0.35 * np.sin(2 * np.pi * t / 13) + 0.2 * np.sin(2 * np.pi * t / 5.3))
    track = wind * 0.35
    phrase = [(4, 2.0), (3, 1.0), (2, 2.5), (0, 3.0), (None, 2.5), (2, 1.5), (4, 1.5), (5, 3.0), (4, 3.5), (None, 4.0),
              (7, 2.0), (5, 1.0), (4, 2.0), (2, 2.0), (3, 1.5), (2, 1.5), (0, 4.5), (None, 5.0)]
    at = 2.0
    for _ in range(2):
        for deg, d in phrase:
            if deg is not None:
                place(track, pipe(note(deg), d * 0.95, breath=0.12) * 0.5, at)
            at += d
    return loopable(track)


def barrow(variant):
    sec = 48.0
    n = int(sec * SR)
    t = np.arange(n) / SR
    root = 55.0 if variant == "a" else 49.0
    swell = 0.6 + 0.4 * np.sin(2 * np.pi * t / (16 if variant == "a" else 12))
    x = drone(root, sec) * swell
    x += drone(root * (1.5 if variant == "a" else 1.2), sec) * 0.4 * (0.5 + 0.5 * np.sin(2 * np.pi * t / 23 + 1))
    return loopable(x)


def drips(sec, count):
    n = int(sec * SR)
    x = np.zeros(n)
    for _ in range(count):
        at = rng.uniform(0, sec - 0.3)
        f = rng.uniform(900, 1800)
        m = int(0.18 * SR)
        k = np.arange(m) / SR
        d = np.sin(2 * np.pi * (f + 900 * np.exp(-k * 40)) * k) * np.exp(-k * 25)
        place(x, d * rng.uniform(0.3, 0.7), at)
    return x


def whispers(sec, count, scale):
    n = int(sec * SR)
    x = np.zeros(n)
    for _ in range(count):
        at = rng.uniform(0, sec - 2)
        m = int(rng.uniform(0.8, 1.6) * SR)
        v = rng.choice([700, 400, 550, 300]) * scale
        w = formants(rng.standard_normal(m), [(v, 1), (v * 2.1, 0.6), (2600 * scale, 0.3)])
        w *= np.sin(np.linspace(0, np.pi, m)) ** 2 * (0.6 + 0.4 * np.sin(np.linspace(0, 6 * np.pi, m)))
        place(x, w * 0.5, at)
    return x


def knocks(sec, count):
    n = int(sec * SR)
    x = np.zeros(n)
    for i in range(count):
        at = 3 + i * (sec - 6) / count + rng.uniform(-1, 1)
        for k in range(3):
            m = int(0.25 * SR)
            j = np.arange(m) / SR
            hit = np.sin(2 * np.pi * 90 * j) * np.exp(-j * 30) + band(rng.standard_normal(m), 200, 900) * np.exp(-j * 50) * 0.5
            place(x, hit, at + k * 0.9)
    return x


def ambience(stage):
    sec = 40.0
    n = int(sec * SR)
    t = np.arange(n) / SR
    wind = band(rng.standard_normal(n), 100, 600) * (0.5 + 0.3 * np.sin(2 * np.pi * t / 9))
    x = wind * 0.25 + drips(sec, 14) * 0.6
    if stage in ("stirring", "waking", "risen", "wrath"):
        x += whispers(sec, 6 if stage == "stirring" else 10, 1.0 if stage == "stirring" else 0.85) * 0.5
    if stage in ("risen", "wrath"):
        x += knocks(sec, 4) * 0.5
    if stage == "wrath":
        x += choir([73.4, 110.0, 146.8], sec, vowel=(500, 900, 2500)) * (0.5 + 0.5 * np.sin(2 * np.pi * t / 10)) * 0.06
    return loopable(x)


def laying():
    sec = 34.0
    track = np.zeros(int(sec * SR))
    chords = [([146.8, 174.6, 220.0], 6), ([130.8, 164.8, 196.0], 6), ([146.8, 185.0, 220.0], 7), ([146.8, 220.0, 293.7], 10)]
    at = 0.5
    for i, (ch, d) in enumerate(chords):
        c = choir(ch, d + 2)
        c *= env(len(c), 2.0, 3.0 if i < 3 else 9.0)
        place(track, c * (1.0 if i < 3 else 0.8), at)
        at += d
    return track  # ends in silence; not a loop


def main():
    os.makedirs(OUT, exist_ok=True)
    save("music_marrowby", marrowby())
    save("music_downs", downs())
    save("music_barrow_a", barrow("a"), peak=0.6)
    save("music_barrow_b", barrow("b"), peak=0.6)
    save("music_laying", laying())
    for s in ("sleeping", "stirring", "waking", "risen", "wrath"):
        save(f"amb_{s}", ambience(s), peak=0.7)


if __name__ == "__main__":
    main()

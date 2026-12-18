"""Makes Barrowtakers' sound effects (M6, issue #79) into content/sounds/.

Two kinds:
- Kenney's CC0 packs (art-source/kenney/: RPG Audio, Impact Sounds),
  trimmed, filtered or layered with ffmpeg;
- sounds synthesised here with numpy where no CC0 file in reach fits
  (bells, whispers, drones, the cracked horn, breath, rumble). They are
  the game's own, under the game's license. Freesound (the shortlist's
  source for these) cannot be reached from where this was built: any of
  them can be swapped for a recorded CC0 file later under the same name.

Needs numpy and ffmpeg (with libvorbis). Run: python3 tools/make-sounds.py
The JSON files next to the sounds (cues, volume, range) are written by hand.
"""
import os
import subprocess
import tempfile
import wave
import numpy as np

HERE = os.path.dirname(__file__)
OUT = os.path.join(HERE, "..", "content", "sounds")
KENNEY = os.path.join(HERE, "..", "art-source", "kenney")
SR = 44100
rng = np.random.default_rng(1)  # fixed seed: the same files every run


# --- helpers --------------------------------------------------------------------
def t(sec):
    return np.arange(int(sec * SR)) / SR


def env(n, attack, release, hold=0.0):
    """Attack, hold and exponential release envelope over n samples."""
    a = int(attack * SR)
    h = int(hold * SR)
    e = np.ones(n)
    if a:
        e[:a] = np.linspace(0, 1, a)
    r = n - a - h
    if r > 0:
        e[a + h :] = np.exp(-np.arange(r) / (release * SR))
    return e


def band(x, lo, hi, soft=0.15):
    """Band-pass by FFT, with soft edges."""
    f = np.fft.rfftfreq(len(x), 1 / SR)
    X = np.fft.rfft(x)
    m = 1 / (1 + np.exp(np.clip(-(f - lo) / (soft * lo + 1), -60, 60))) / (1 + np.exp(np.clip((f - hi) / (soft * hi + 1), -60, 60)))
    return np.fft.irfft(X * m, len(x))


def formants(x, peaks, width=0.12):
    f = np.fft.rfftfreq(len(x), 1 / SR)
    X = np.fft.rfft(x)
    m = sum(np.exp(-(((f - p) / (p * width)) ** 2)) * g for p, g in peaks)
    return np.fft.irfft(X * m, len(x))


def noise(sec):
    return rng.standard_normal(int(sec * SR))


def brown(sec):
    b = np.cumsum(rng.standard_normal(int(sec * SR)))
    b -= np.convolve(b, np.ones(2000) / 2000, mode="same")
    return b / (np.abs(b).max() + 1e-9)


def norm(x, peak=0.89):
    return x / (np.abs(x).max() + 1e-9) * peak


def mix(*parts):
    n = max(len(p) + int(at * SR) for p, at in parts)
    out = np.zeros(n)
    for p, at in parts:
        s = int(at * SR)
        out[s : s + len(p)] += p
    return out


def bell(freq, sec, partials=((1, 1), (2.0, 0.6), (2.76, 0.45), (5.4, 0.25), (8.9, 0.12)), decay=1.2):
    tt = t(sec)
    x = sum(g * np.sin(2 * np.pi * freq * r * tt) * np.exp(-tt * r / decay) for r, g in partials)
    return x * env(len(tt), 0.002, sec)


def whisper(sec, scale=1.0, syllables=3):
    """Breathy voiced-less syllables through moving formants."""
    parts = []
    vowels = [(700, 1200, 2600), (400, 2000, 2800), (550, 900, 2500), (300, 800, 2400)]
    syl = sec / syllables
    for i in range(syllables):
        v = vowels[(i * 3 + int(scale * 10)) % len(vowels)]
        n = noise(syl * 0.9)
        s = formants(n, [(v[0] * scale, 1.0), (v[1] * scale, 0.7), (v[2] * scale, 0.4)])
        s *= env(len(s), 0.06, syl * 0.25, hold=syl * 0.3)
        parts.append((s, i * syl))
    hiss = band(noise(sec), 3000, 9000) * 0.15 * env(int(sec * SR), 0.1, sec * 0.3, sec * 0.4)
    return mix(*parts, (hiss, 0))


def saw(freq, tt):
    return 2 * ((freq * tt) % 1) - 1


def kenney(path):
    """Reads a Kenney .ogg as mono float samples at SR."""
    with tempfile.NamedTemporaryFile(suffix=".wav") as f:
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", os.path.join(KENNEY, path), "-ac", "1", "-ar", str(SR), f.name], check=True)
        with wave.open(f.name) as w:
            a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(float) / 32768
    return a


def pitch(x, f):
    """Resamples: f > 1 is higher and shorter."""
    idx = np.arange(0, len(x) - 1, f)
    return np.interp(idx, np.arange(len(x)), x)


def save(name, x, peak=0.89):
    x = norm(x, peak)
    fade = min(len(x), int(0.01 * SR))
    x[-fade:] *= np.linspace(1, 0, fade)
    os.makedirs(OUT, exist_ok=True)
    with tempfile.NamedTemporaryFile(suffix=".wav") as f:
        with wave.open(f.name, "w") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(SR)
            w.writeframes((x * 32767).astype(np.int16).tobytes())
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", f.name, "-c:a", "libvorbis", "-q:a", "3",
                        os.path.join(OUT, name + ".ogg")], check=True)


# --- the sounds (docs/art-and-audio.md, Audio) ------------------------------------------
RPG = "kenney_rpgaudio/Audio"
IMP = "kenney_impactsounds/Audio"
FAMILY_NOTE = {"leaden": 65.4, "brine": 73.4, "gnawing": 82.4, "feeble": 87.3, "wightsworn": 98.0, "whispering": 110.0}
KINGS = {"hrothmund": 0.85, "aelfrun": 1.25, "cyneward": 0.8, "eadric": 0.9, "twins": 1.05, "saelred": 0.7}


def main():
    # Cist break: wood and stone crack.
    for i in range(3):
        wood = kenney(f"{IMP}/impactWood_heavy_00{i}.ogg")
        stone = pitch(kenney(f"{IMP}/impactPlate_heavy_00{i}.ogg"), 0.8)
        save(f"cist_break_{i}", mix((wood, 0), (stone * 0.6, 0.03), (band(noise(0.4), 800, 4000) * env(int(0.4 * SR), 0.001, 0.08) * 0.3, 0)))
    # Relic pickup: a soft chime and a low note in the family's tone.
    for fam, f0 in FAMILY_NOTE.items():
        chime = bell(1318, 1.2, decay=0.5) * 0.5
        tt = t(1.4)
        low = (np.sin(2 * np.pi * f0 * tt) + 0.3 * np.sin(2 * np.pi * f0 * 2 * tt)) * env(len(tt), 0.05, 0.5)
        save(f"relic_pickup_{fam}", mix((chime, 0), (low * 0.8, 0.05)))
    # Curse settles (a breathy swell) and lifts (an exhale).
    n = band(noise(1.3), 300, 2500)
    save("curse_settles", formants(n, [(500, 1), (1500, 0.5)]) * np.linspace(0, 1, len(n)) ** 2 * env(len(n), 0.0, 0.25, 1.0))
    n = band(noise(1.1), 200, 1800)
    save("curse_lifts", formants(n, [(400, 1), (1100, 0.4)]) * env(len(n), 0.08, 0.35))
    # Wake stingers: a drum, deeper each stage, and more whispers.
    for k, stage in enumerate(("stirring", "waking", "risen", "wrath")):
        f0 = 90 - 15 * k
        tt = t(2.5)
        drum = np.sin(2 * np.pi * (f0 * tt + 40 * (1 - np.exp(-tt * 12)) / 12)) * env(len(tt), 0.002, 0.5)
        drum += band(noise(2.5), 60, 300) * env(len(tt), 0.001, 0.12) * 0.5
        parts = [(drum, 0)]
        for j in range(k + 1):
            parts.append((whisper(1.4, scale=0.9 + 0.1 * j, syllables=2 + j) * 0.25, 0.3 + 0.35 * j))
        if stage == "wrath":
            parts.append((drum * 0.8, 0.6))
        save(f"stinger_{stage}", mix(*parts))
    # Earthfall: rumble and rockfall.
    rumble = band(brown(3.0), 25, 180) * env(int(3.0 * SR), 0.2, 0.8, 1.2)
    rocks = [(kenney(f"{IMP}/impactMining_00{i % 5}.ogg") * 0.5, 0.3 + 0.27 * i) for i in range(8)]
    save("earthfall", mix((rumble, 0), *rocks))
    # Wight rise: scrape and groan.
    sc = band(noise(1.0), 1200, 3500) * (0.5 + 0.5 * np.sin(2 * np.pi * 7 * t(1.0))) * env(int(SR), 0.05, 0.3, 0.4)
    tt = t(1.6)
    groan = band(saw(80 + 6 * np.sin(2 * np.pi * 3 * tt), tt), 60, 700) * env(len(tt), 0.3, 0.5, 0.5)
    save("wight_rise", mix((sc * 0.6, 0), (groan, 0.4)))
    # The king's rising: a long horn, cracked.
    tt = t(3.6)
    f = 98 * (1 + 0.01 * np.sin(2 * np.pi * 5 * tt)) * (1 - 0.06 * (tt > 2.2) * (tt - 2.2))
    horn = saw(f, tt) * 0.6 + saw(f * 1.012, tt) * 0.4
    horn = band(horn, 70, 1800) * env(len(tt), 0.25, 0.6, 2.4)
    crack = band(noise(3.6), 1500, 5000) * (rng.random(len(tt)) > 0.997) * 4
    save("king_rising", horn + crack * env(len(tt), 0.2, 0.6, 2.4))
    # Ward warning: a single bell, muffled.
    b = kenney(f"{IMP}/impactBell_heavy_002.ogg")
    save("ward_warning", band(mix((b, 0), (bell(220, 2.0, decay=0.8) * 0.4, 0)), 80, 900))
    # Claimant arrives (a sharp low string and a whisper) and fades (a breath out).
    n = int(2.4 * SR)
    period = int(SR / 55)
    buf = rng.uniform(-1, 1, period)
    out = np.zeros(n)
    for i in range(n):  # Karplus-Strong: a plucked low string
        out[i] = buf[i % period]
        buf[i % period] = 0.996 * 0.5 * (buf[i % period] + buf[(i + 1) % period])
    save("claimant_arrives", mix((out, 0), (whisper(1.2, scale=0.75, syllables=3) * 0.35, 0.5)))
    n = band(noise(1.8), 150, 1200)
    save("claimant_fades", formants(n, [(350, 1), (900, 0.4)]) * env(len(n), 0.15, 0.5))
    # Cleansing rite: the hand-bell toll, and the salt hiss at the end.
    save("rite_toll", kenney(f"{IMP}/impactBell_heavy_000.ogg"))
    n = band(noise(1.2), 4000, 12000)
    save("salt_hiss", n * env(len(n), 0.01, 0.35), peak=0.6)
    # Name whispers, pitched per king.
    for king, s in KINGS.items():
        save(f"name_{king}", whisper(1.3, scale=s, syllables=3))
    # Coins (fence and shops) and the market bell (a commission announced).
    save("coins_0", kenney(f"{RPG}/handleCoins.ogg"))
    save("coins_1", kenney(f"{RPG}/handleCoins2.ogg"))
    big = bell(330, 3.0, decay=1.6)
    save("market_bell", mix((big, 0), (big, 1.1), (big, 2.2)))
    # Calling skills: spade thuds, bells, sling whirs.
    for i, name in enumerate(("spadework", "shore_up", "bury", "earthbreaker")):
        thud = kenney(f"{IMP}/impactMining_00{i}.ogg")
        if name == "earthbreaker":
            thud = mix((thud, 0), (band(brown(1.5), 25, 150) * env(int(1.5 * SR), 0.01, 0.4), 0))
        if name == "bury":
            thud = mix((thud, 0), (kenney(f"{IMP}/impactSoft_heavy_001.ogg"), 0.12))
        save(f"skill_{name}", thud)
    for i, (name, p) in enumerate((("toll", 1.0), ("knell", 0.75), ("hush", 1.25), ("passing_bell", 0.9))):
        b = pitch(kenney(f"{IMP}/impactBell_heavy_00{i + 1}.ogg"), p)
        if name == "passing_bell":
            b = mix((b, 0), (b * 0.6, 0.45))
        save(f"skill_{name}", b)
    tt = t(0.6)
    whir = band(noise(0.6), 300, 2500) * (0.5 + 0.5 * np.sin(2 * np.pi * (6 + 10 * tt) * tt)) * env(len(tt), 0.05, 0.12, 0.3)
    save("skill_sling_stone", mix((whir, 0), (kenney(f"{RPG}/knifeSlice.ogg") * 0.5, 0.45)))
    save("skill_pepper_shot", mix((whir, 0), (band(noise(0.3), 2000, 8000) * env(int(0.3 * SR), 0.001, 0.08), 0.45)))
    save("skill_tripline", mix((kenney(f"{RPG}/creak1.ogg"), 0), (kenney(f"{RPG}/metalLatch.ogg"), 0.2)))
    save("skill_volley", mix((whir, 0), (whir * 0.8, 0.12), (whir * 0.7, 0.24)))
    # Knocking under the Lid: three slow knocks.
    k = kenney(f"{IMP}/impactWood_heavy_003.ogg")
    k = band(pitch(k, 0.7), 40, 1200)
    save("lid_knock", mix((k, 0), (k, 1.1), (k, 2.2)))
    print("sounds written to", os.path.relpath(OUT))


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""Builds the Orchestra and Real life packs from free recordings, and sounds/credits.html.

Everything used here may be redistributed inside the extension:
  VSCO 2 Community Edition   CC0 1.0      real orchestra instruments, one note per file
  Sonic Pi samples           CC0 1.0      from freesound.org
  ESC-10 (part of ESC-50)    CC BY 3.0    only clips whose freesound original is CC0

Usage:  python3 tools/recorded_packs.py       (needs numpy, scipy, ffmpeg and curl)
The sources are downloaded once, to .sources/ (not in the repository).
"""
import json
import os
import re
import subprocess
from urllib.parse import quote

import numpy as np

from generate_sounds import OUT, SR, finish, place, write_mp3

ROOT = os.path.dirname(OUT)
CACHE = os.path.join(ROOT, ".sources")
VSCO = "https://raw.githubusercontent.com/sgossner/VSCO-2-CE/master/"
SONIC = "https://raw.githubusercontent.com/sonic-pi-net/sonic-pi/dev/etc/samples/"
ESC = "https://raw.githubusercontent.com/karolpiczak/ESC-50/master/audio/"


def fetch(base, name):
    path = os.path.join(CACHE, re.sub(r"[^\w.#-]+", "_", name))
    if not os.path.exists(path):
        os.makedirs(CACHE, exist_ok=True)
        subprocess.run(["curl", "-sSf", "--retry", "3", "-o", path, base + quote(name)], check=True)
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", path, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
                         check=True, capture_output=True).stdout
    return np.frombuffer(raw, "<f4").astype(float)


def trim(x, threshold=0.03):
    """Drops the silence before the sound starts."""
    x = x / (np.max(np.abs(x)) or 1)
    return x[max(0, np.argmax(np.abs(x) > threshold) - int(0.004 * SR)):]


def cut(x, dur, fade=0.08):
    x = x[:int(dur * SR)].copy()
    n = min(int(fade * SR), len(x))
    x[-n:] *= np.linspace(1, 0, n) ** 1.5
    return x


def loud(x, target=0.27):
    """Same loudness for every sound: the loudest 0.2 s reach `target`, peaks are rounded off."""
    x = x - np.mean(x)
    n = min(int(0.2 * SR), len(x))
    power = np.convolve(x ** 2, np.ones(n) / n, "valid").max()
    x = x * target / np.sqrt(power)
    return np.tanh(x * 1.2) / 1.2


def pitch(x):
    """Fundamental as a (fractional) MIDI note, from the autocorrelation of the first part of the note."""
    x = x[int(0.05 * SR):int(0.05 * SR) + 8192]
    x = x - x.mean()
    spectrum = np.fft.rfft(x * np.hanning(len(x)), 4 * len(x))
    ac = np.fft.irfft(np.abs(spectrum) ** 2)[:len(x)]
    ac = ac / (ac[0] or 1) / np.linspace(1, 0.2, len(x))
    low, high = SR // 2500, SR // 40
    first = low + np.argmax(ac[low:high] < 0.2)
    peaks = [i for i in range(first, high) if ac[i] >= ac[i - 1] and ac[i] >= ac[i + 1]]
    best = max(ac[i] for i in peaks)
    lag = next(i for i in peaks if ac[i] > 0.85 * best)
    return 69 + 12 * np.log2(SR / lag / 440)


NOTE = {"C": 0, "C#": 1, "D": 2, "D#": 3, "E": 4, "F": 5, "F#": 6, "G": 7, "G#": 8, "A": 9, "A#": 10, "B": 11}


class Instrument:
    """Plays any note from the recorded ones, by changing the speed of the nearest."""

    def __init__(self, pattern, names, octave):
        self.files = {12 * (int(n[-1]) + octave) + NOTE[n[:-1]]: pattern.format(n) for n in names.split()}
        self.loaded = {}

    def __call__(self, m, dur, level=1.0, fade=0.08):
        base = min(self.files, key=lambda k: abs(k - m))
        if base not in self.loaded:
            x = trim(fetch(VSCO, self.files[base]))
            real = pitch(x)
            if abs(real - base) > 0.7:
                print(f"  check the pitch of {self.files[base]}: named {base}, measured {real:.2f}")
                real = base
            self.loaded[base] = (x, real)
        x, real = self.loaded[base]
        speed = 2 ** ((m - real) / 12)
        x = np.interp(np.arange(0, len(x) - 1, speed), np.arange(len(x)), x)
        return cut(x, dur, fade) * level


def vsco(name):
    return trim(fetch(VSCO, name))


def chord(instrument, notes, dur, level=1.0, fade=0.12):
    return sum(np.pad(n, (0, int(dur * SR) + 1 - len(n))) for n in (instrument(m, dur, level / len(notes) ** 0.5, fade) for m in notes))


def orchestra():
    trumpet = Instrument("Brass/Trumpet/stac/Sum_SHTrumpet_stac_{}_v3_rr1.wav", "F2 A2 C3 D#3 F3 G3 A#3 D4 F4 A4 C5", 2)
    horn = Instrument("Brass/F Horn/stac/MOHorn_stac_{}_v3_rr1.wav", "A#1 D2 F2 A2 C3 D4 F4", 2)
    bone = Instrument("Brass/Tenor Trombone/sus/tenortbn_sus_{}_v3_1.wav", "A#1 D#1 F1 D2 F2 C3 C#3 D#3 F3", 2)
    fall = Instrument("Brass/OldTrombone/Fall/Trombone_Fall_{}_1.wav", "G1 A1 A#1 C2 D2 E2 F2 G2 A2", 2)
    pizz = Instrument("Strings/Violin Section/Pizz/VlnEns_Pizz_{}_v2_rr1.wav", "G2 B2 D3 F#3 A3 C4 E4 G4 B4 D5", 2)
    violins = Instrument("Strings/Violin Section/susVib/VlnEns_susVib_{}_v2.wav", "G2 B2 D3 F#3 A3 C4 E4 G4 B4 D5", 2)
    short = Instrument("Strings/Violin Section/Spic/VlnEns_Spic_{}_v2_rr1.wav", "G2 B2 D3 F#3 A3 C4 E4 G4 B4 D5", 2)
    tremolo = Instrument("Strings/Violin Section/Trem/VlnEns_Trem_{}_v2.wav", "G2 B2 D3 A3 C4 E4 G4", 2)
    harp = Instrument("Strings/Harp/KSHarp_{}_mf.wav", "D2 F2 A2 C3 E3 G3 B3 D4 F4 A4 C5 E5 G5 B5 D6 F6", 1)
    bassoon = Instrument("Woodwinds/Bassoon/stac/PSBassoon_{}_v2_rr1.wav", "F1 A1 C2 E2 G2 A2 C3", 2)
    clarinet = Instrument("Woodwinds/Clarinet/stac/DCClar_stac_{}_v2_rr1_sum.wav", "D2 F2 A#2 D3 F3 A#3 D4 F4", 2)
    flute = Instrument("Woodwinds/Flute/stac/LDFlute_stac_{}_v2_rr1.wav", "A3 C4 E4 A4 C5 E5 A5", 2)
    glock = Instrument("Percussion/Glock/glock_medium_{}.wav", "G4 C5 G5 C6 G6", 2)
    timpani = lambda n, v=4: vsco(f"Percussion/Timpani/Timpani{n}_Hit_v{v}_rr1_Sum.wav")
    crash = vsco("VSCO 1 Percussion/varMetal/Cymbals/clash/crash_hit_ff_loose.wav")
    gong = vsco("VSCO 1 Percussion/varMetal/Gong/gong_hit_ff.wav")
    bass_drum = vsco("VSCO 1 Percussion/drums/bass/bdrum_fff_1.wav")
    snare = vsco("VSCO 1 Percussion/drums/snare/drum1/snare1_ff_1.wav")
    triangle = vsco("VSCO 1 Percussion/varMetal/triangle/2/triangle2_hit_mp.wav")
    roll = vsco("Percussion/Timpani/Rolls/Timpani3_Roll_v5_rr1_Sum.wav")
    gliss = vsco("Miscellania Raw/Misc 2/glock_glisses/glock_fx_up_pentatonic_med_01.wav")
    wood = vsco("VSCO 1 Percussion/varWood/wood_click_f.wav")
    rattle = vsco("VSCO 1 Percussion/varWood/vibraslap2.wav")
    swell = lambda x: x * np.linspace(0.15, 1, len(x)) ** 1.5
    return {
        "brilliant": ("Brass fanfare", place(2.2, [(0, trumpet(67, .16)), (.13, trumpet(67, .16)), (.26, trumpet(67, .16)),
                                                   (.4, chord(bone, (48, 55, 60, 64), 1.5, .9, .5)), (.4, chord(trumpet, (67, 72, 76), .5)),
                                                   (.4, cut(crash, 1.7, 1.2) * .5), (.4, cut(timpani(2), 1.2, .6) * .6), (.45, glock(84, 1.2, .3, .8))])),
        "great": ("Harp run", place(1.7, [(i * .055, harp(m, 1.2, .8, .8)) for i, m in enumerate((60, 64, 67, 72, 76, 79, 84))] + [(.36, chord(violins, (72, 76, 79), 1.0, .5, .6))])),
        "tricky": ("Tiptoe strings", place(1.4, [(i * .15, pizz(m, .4)) for i, m in enumerate((64, 63, 67, 66, 70))] + [(.86, bassoon(46, .35, .9))])),
        "best": ("Harp and bell", place(1.1, [(0, harp(72, .9, 1, .6)), (.09, harp(79, 1.0, 1, .7)), (.09, glock(91, .9, .35, .6))])),
        "excellent": ("Triangle", place(.9, [(0, cut(triangle, .9, .6)), (0, flute(84, .3, .4))])),
        "good": ("Plucked strings", place(.5, [(0, chord(pizz, (60, 67), .45, 1, .25))])),
        "book": ("Baton taps", place(.45, [(0, cut(wood, .2)), (.16, cut(wood, .25) * .8)])),
        "inaccuracy": ("Unsure clarinet", place(.7, [(0, clarinet(65, .25)), (.2, clarinet(64, .4, .9, .2))])),
        "mistake": ("Grumpy bassoon", place(.9, [(0, bassoon(50, .25)), (.2, bassoon(47, .25)), (.4, bassoon(41, .5, 1.1, .2))])),
        "miss": ("Rattle", cut(rattle, 1.1, .5)),
        "blunder": ("Sad trombone", place(2.6, [(0, bone(58, .34, 1, .06)), (.36, bone(57, .34, 1, .06)), (.72, bone(56, .34, 1, .06)), (1.08, fall(55, 1.4, 1.3, .4))])),
        "checkmate": ("Grand finale", place(3.0, [(0, swell(cut(roll, .75, .05)) * .8), (.7, cut(bass_drum, 1.5, .8)), (.7, cut(crash, 2.2, 1.6) * .8),
                                                  (.7, chord(bone, (48, 55, 60, 64), 1.6, 1.1, .7)), (.7, chord(trumpet, (67, 72, 79), .6, 1.1)),
                                                  (.7, chord(violins, (72, 76, 84), 1.8, .7, .9)), (1.1, cut(timpani(2), 1.2, .6) * .8), (1.3, cut(timpani(2), 1.4, .8) * .9)])),
        "draw": ("Clarinets agree", place(1.0, [(0, chord(clarinet, (60, 64), .3)), (.24, chord(clarinet, (60, 65), .3)), (.48, chord(clarinet, (60, 64), .5, 1, .3))])),
        "gameover": ("Gong", cut(gong, 2.6, 1.8)),
        "check": ("Trumpet call", place(.7, [(0, trumpet(67, .16)), (.14, trumpet(72, .5, 1, .25))])),
        "capture": ("Drum hit", place(.6, [(0, cut(bass_drum, .5, .3)), (0, cut(snare, .3, .2) * .7), (0, chord(short, (48, 55), .3, .6))])),
        "castle": ("Two timpani", place(.9, [(0, cut(timpani(4), .4, .2)), (.2, cut(timpani(2), .7, .4))])),
        "promote": ("Coronation", place(2.0, [(0, cut(gliss, 1.0, .4) * .7), (0, swell(chord(tremolo, (67, 72, 76), .6, .7, .05))),
                                              (.6, chord(horn, (60, 64, 67, 72), .7, 1)), (.6, cut(crash, 1.3, .9) * .4), (.6, chord(violins, (72, 76, 79), 1.3, .6, .7))])),
    }


# name: (label of the source, freesound user, freesound sound id)
FREESOUND = {
    "perc_till": ("Zott820", 209578), "perc_bell": ("AlaskaRobotics", 221515), "perc_snap": ("SoundCollectah", 109400),
    "elec_pop": ("looppool", 13134), "perc_door": ("hullum", 415579), "perc_swoosh": ("hullum", 415580),
    "misc_crow": ("davidworksonline", 54973), "drum_roll": ("Heigh-hoo", 19433), "drum_splash_hard": ("menegass", 100060),
    "drum_heavy_kick": ("Zajo", 4832), "drum_snare_hard": ("menegass", 100058), "vinyl_scratch": ("hello_flowers", 28681), "vinyl_rewind": ("TasmanianPower", 162493),
    "guit_e_slide": ("Suva", 2410), "drum_cowbell": ("Neotone", 75338),
    "5-219342-A-38": ("fatbass", 219342), "4-208021-A-1": ("cocoricosound", 208021), "2-82538-A-21": ("Electron John", 82538),
    "4-167077-A-20": ("Julien Matthey", 167077), "3-170015-A-0": ("fabiopx", 170015),
}
used = {}


def real_life():
    def get(kind, name):
        used.setdefault(kind, []).append(name)
        return trim(fetch(SONIC, name + ".flac") if name[0].isalpha() else fetch(ESC, name + ".wav"))

    till = get("brilliant", "perc_till")
    rooster = get("great", "4-208021-A-1")
    clock = get("tricky", "5-219342-A-38")
    ding = get("best", "perc_bell")
    snap = get("excellent", "perc_snap")
    pop = get("good", "elec_pop")
    cowbell = get("book", "drum_cowbell")
    sneeze = get("inaccuracy", "2-82538-A-21")
    crow = get("mistake", "misc_crow")
    swoosh = get("miss", "perc_swoosh")
    baby = fetch(ESC, "4-167077-A-20.wav")[int(3.82 * SR):]
    used["blunder"] = ["4-167077-A-20"]
    roll, splash, kick = get("checkmate", "drum_roll"), get("checkmate", "drum_splash_hard"), get("checkmate", "drum_heavy_kick")
    scratch = get("draw", "vinyl_scratch")
    rewind = get("gameover", "vinyl_rewind")
    bark = get("check", "3-170015-A-0")
    snare = get("capture", "drum_snare_hard")
    used["capture"].append("drum_heavy_kick")
    door = get("castle", "perc_door")
    slide = get("promote", "guit_e_slide")
    tick = cut(clock, .22)
    return {
        "brilliant": ("Cash register", cut(till, 1.9, .6)),
        "great": ("Rooster", cut(rooster, 2.0, .15)),
        "tricky": ("Ticking clock", place(1.5, [(0, tick), (.42, tick * .85), (.84, tick), (1.26, tick * .85)])),
        "best": ("Counter bell", cut(ding, 1.3, .9)),
        "excellent": ("Finger snap", cut(snap, .3)),
        "good": ("Pop", place(.2, [(0, pop)])),
        "book": ("Cowbell", cut(cowbell, .35)),
        "inaccuracy": ("Sneeze", cut(sneeze, .85, .1)),
        "mistake": ("Crow", place(1.05, [(0, crow), (.52, crow * .85)])),
        "miss": ("Swoosh", cut(swoosh, .6)),
        "blunder": ("Crying baby", cut(baby, 1.05, .1)),
        "checkmate": ("Drum roll and crash", place(3.2, [(0, cut(roll, 1.25, .05) * np.linspace(.4, .9, int(1.25 * SR))), (1.25, cut(splash, 1.9, 1.2)), (1.25, kick)])),
        "draw": ("Record scratch", place(.7, [(0, scratch), (.3, scratch * .9)])),
        "gameover": ("Tape rewind", cut(rewind, 2.0, .4)),
        "check": ("Dog bark", place(.75, [(0, cut(bark, .34)), (.36, cut(bark, .34) * .9)])),
        "capture": ("Drum smack", place(.45, [(0, cut(snare, .4)), (0, kick)])),
        "castle": ("Door", cut(door, 1.3, .3)),
        "promote": ("Guitar slide", cut(slide, 2.0, .8)),
    }


def credits(labels):
    link = lambda url, text: f'<a href="{url}" target="_blank" rel="noopener">{text}</a>'
    cc0 = link("https://creativecommons.org/publicdomain/zero/1.0/", "CC0 1.0")
    names = lambda kind: ", ".join(
        link(f"https://freesound.org/s/{FREESOUND[n][1]}/", FREESOUND[n][0]) + ("" if n[0].isalpha() else f" (ESC-10 clip {n})") for n in used[kind])
    rows = "\n".join(f"    <li><b>{labels[kind]}</b>: {names(kind)}</li>" for kind in labels)
    return f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Sound credits - Chess Review Sounds</title>
  <style>
    @font-face {{ font-family: 'CRS Slab'; src: url(../fonts/alfa-slab-one.woff2); }}
    @font-face {{ font-family: 'CRS Text'; src: url(../fonts/zilla-slab-500.woff2); font-weight: 500; }}
    @font-face {{ font-family: 'CRS Text'; src: url(../fonts/zilla-slab-700.woff2); font-weight: 700; }}
    body {{ max-width: 660px; margin: 0 auto; padding: 32px 24px; background: #fbf6e6; color: #1c211d; font: 500 18px/1.5 'CRS Text', Georgia, serif; }}
    h1, h2 {{ font-family: 'CRS Slab', Georgia, serif; font-weight: 400; line-height: 1.1; }}
    h2 {{ margin-top: 32px; }}
    ul {{ padding: 0; list-style: none; }}
    li {{ padding: 6px 0; border-top: 1px solid #b9cbd6; }}
    a {{ color: inherit; }}
  </style>
</head>
<body>
  <!-- Written by tools/recorded_packs.py -->
  <h1>Where the sounds come from</h1>
  <h2>Orchestra</h2>
  <p>Played from recordings of real instruments: {link("https://github.com/sgossner/VSCO-2-CE", "VSCO 2 Community Edition")} by Versilian Studios,
  recorded by Sam Gossner and Simon Dalzell, {cc0}. The melodies are ours.</p>
  <h2>Real life</h2>
  <p>Recordings published on freesound.org under {cc0}, cut, repeated or mixed by us. They were taken from the samples of
  {link("https://github.com/sonic-pi-net/sonic-pi", "Sonic Pi")} (CC0) and, where marked, from ESC-10, part of
  {link("https://github.com/karolpiczak/ESC-50", "ESC-50")} by Karol J. Piczak, {link("https://creativecommons.org/licenses/by/3.0/", "CC BY 3.0")}.
  Thank you to everyone who recorded them:</p>
  <ul>
{rows}
  </ul>
  <h2>Classic, Arcade, Medieval, Horror</h2>
  <p>Our own sounds, made with code. So are the checkmate scenes.</p>
  <h2>Music in the clips</h2>
  <p>Our own arrangements of public domain pieces by Edvard Grieg, Ludwig van Beethoven and the Toccata attributed to J. S. Bach.</p>
</body>
</html>
"""


def main():
    path = os.path.join(OUT, "index.json")
    with open(path, encoding="utf-8") as f:
        index = json.load(f)
    packs = [p for p in index["packs"] if p["id"] not in ("orchestra", "life")]
    for pack_id, name, scene, made in (("orchestra", "Orchestra", "axe", orchestra()), ("life", "Real life", "pistol", real_life())):
        sounds = {}
        for kind in packs[0]["sounds"]:
            label, x = made[kind]
            file = f"{pack_id}-{kind}.mp3"
            x = loud(x)
            write_mp3(finish(x, peak=np.max(np.abs(x))), os.path.join(OUT, file))
            sounds[kind] = [{"file": file, "label": label}]
        packs.append({"id": pack_id, "name": name, "finisher": scene, "sounds": sounds})
    index["packs"] = packs
    with open(path, "w", encoding="utf-8") as f:
        json.dump(index, f, indent=2)
        f.write("\n")
    with open(os.path.join(OUT, "credits.html"), "w", encoding="utf-8") as f:
        f.write(credits({kind: s[0]["label"] for kind, s in packs[-1]["sounds"].items()}))


if __name__ == "__main__":
    main()

"""Sounds for moves without a classification (check, capture, castling, promotion), four per pack.

Used by generate_packs.py. Run on its own it only writes these files and adds them to sounds/index.json.
"""
import json
import os

import numpy as np

from generate_packs import SR, bandpass, box, chip, clang, crunch, drum, horn, lute, n_of, run, cluster, heart, swell
from generate_sounds import OUT, bell, expdecay, finish, highpass, lowpass, midi, noise, place, pluck, sine, write_mp3


def knock(f, dur=0.16, tau=0.03):
    n = n_of(dur)
    return sine(np.linspace(f, f * 0.7, n), dur) * expdecay(n, tau) + 0.35 * lowpass(noise(dur), 2500) * expdecay(n, 0.008)


def snap(dur=0.2, tau=0.02):
    return highpass(noise(dur), 1800) * expdecay(n_of(dur), tau)


def sounds():
    return {
        "classic": {
            "check": ("Alert", place(0.6, [(0, pluck(midi(81), 0.3, 0.09)), (0.1, pluck(midi(86), 0.45, 0.14))])),
            "capture": ("Snap", place(0.35, [(0, knock(330)), (0, snap() * 0.8), (0.07, knock(190) * 0.8)])),
            "castle": ("Double knock", place(0.45, [(0, knock(260)), (0.15, knock(210))])),
            "promote": ("New queen", place(1.2, [(i * 0.06, bell(midi(m), 0.8, 0.3)) for i, m in enumerate((72, 76, 79, 84, 88))])),
        },
        "arcade": {
            "check": ("Warning", run([84, 78, 84, 78], 0.07, 0.08, duty=0.5)),
            "capture": ("Pixel punch", place(0.35, [(0, crunch(0.3, 0.05)), (0, chip(60, 0.2, 0.5, 0.06, -20))])),
            "castle": ("Shield up", place(0.5, [(0, chip(57, 0.16, 0.5, None, 7)), (0.17, chip(64, 0.28, 0.25, None, 7))])),
            "promote": ("Evolve", run([60, 67, 64, 72, 67, 76, 72, 84], 0.06, 0.3, tau=0.16)),
        },
        "medieval": {
            "check": ("War horn", place(0.8, [(0, horn(62, 0.18)), (0.2, horn(69, 0.55, 2000))])),
            "capture": ("Sword hit", place(0.7, [(0, clang(0.6, 0.1)), (0, drum(150, 0.3, 0.06))])),
            "castle": ("Drawbridge", place(0.9, [(0, drum(90, 0.4, 0.08)), (0.22, drum(75, 0.6, 0.14) * 1.2), (0.22, lowpass(noise(0.4), 600) * expdecay(n_of(0.4), 0.09))])),
            "promote": ("Coronation", place(1.6, [(i * 0.14, lute(m, 0.5)) for i, m in enumerate((60, 64, 67))] + [(0.44, horn(72, 1.0, 2000)), (0.44, horn(76, 1.0)), (0.44, bell(midi(84), 1.0, 0.4) * 0.4)])),
        },
        "horror": {
            "check": ("Knife strings", place(0.8, [(0, cluster((86, 87), 0.13, 6000, 0.002, 0.05)), (0.2, cluster((86, 87), 0.13, 6000, 0.002, 0.05)), (0.4, cluster((86, 87), 0.3, 6000, 0.002, 0.2))])),
            "capture": ("Bone crack", place(0.4, [(0, snap(0.1, 0.006)), (0.035, snap(0.1, 0.008) * 0.8), (0.08, knock(120, 0.25, 0.05))])),
            "castle": ("Locked in", place(0.9, [(0, drum(60, 0.5, 0.12) * 1.3), (0.28, bandpass(noise(0.12), 1500, 5000) * expdecay(n_of(0.12), 0.015)), (0.36, bandpass(noise(0.12), 1500, 5000) * expdecay(n_of(0.12), 0.015) * 0.7)])),
            "promote": ("It rises", place(1.8, [(0, swell(cluster((45, 51, 57), 0.9, 1800, 0.01, 0.8))), (0.9, box(81)), (1.0, box(87) * 0.8), (0.9, heart() * 1.2)])),
        },
    }


def add(packs):
    """Writes the files and adds them to the pack list of index.json."""
    made = sounds()
    for pack in packs:
        for kind, (label, x) in made[pack["id"]].items():
            file = f"{kind}-1.mp3" if pack["id"] == "classic" else f"{pack['id']}-{kind}.mp3"
            write_mp3(finish(x, peak=0.5 if pack["id"] == "arcade" else 0.75), os.path.join(OUT, file))
            pack["sounds"][kind] = [{"file": file, "label": label}]


if __name__ == "__main__":
    path = os.path.join(OUT, "index.json")
    with open(path, encoding="utf-8") as f:
        index = json.load(f)
    add(index["packs"])
    with open(path, "w", encoding="utf-8") as f:
        json.dump(index, f, indent=2)
        f.write("\n")

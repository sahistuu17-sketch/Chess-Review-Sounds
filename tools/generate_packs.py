#!/usr/bin/env python3
"""Generates the Arcade, Medieval and Horror packs and the pack index.

Like generate_sounds.py (the Classic pack, whose building blocks are reused here), every
sound is synthesized from scratch, so the packs are free of third-party copyright.

Usage:  python3 tools/generate_packs.py         (needs numpy, scipy and ffmpeg)
Output: sounds/<pack>-<type>.mp3 and sounds/index.json
"""
import json
import os

import numpy as np

from generate_sounds import (OUT, SOUNDS, SR, adsr, bandpass, bell, expdecay, finish, highpass, lowpass, midi,
                             noise, place, pluck, saw, sine, square, t_axis, write_mp3)


def n_of(dur):
    return int(SR * dur)


# ---------- Arcade: pulse waves, fast arpeggios, noise bursts ----------
def chip(m, dur, duty=0.25, tau=None, slide=0.0):
    n = n_of(dur)
    x = square(midi(m + np.linspace(0, slide, n)), dur, duty)
    return lowpass(x, 9000) * (expdecay(n, tau) if tau else 1) * adsr(n, 0.002, 0.01, 0.8, 0.02)


def run(notes, step, dur=None, **kw):
    return place(step * len(notes) + (dur or step), [(i * step, chip(m, dur or step, **kw)) for i, m in enumerate(notes)])


def crunch(dur, tau, hold=12):
    x = np.repeat(noise(dur)[::hold], hold)[:n_of(dur)]
    return x * expdecay(len(x), tau)


def arcade():
    low = place(0.9, [(0, chip(40, 0.8, 0.5, 0.3, -16))])
    return {
        "brilliant": ("Level up", run([72, 76, 79, 84, 79, 84, 88, 91], 0.075, 0.16, tau=0.12)),
        "great": ("Power-up", chip(60, 0.45, 0.25, None, 24)),
        "tricky": ("Warp", place(0.8, [(0, chip(76, 0.2, 0.125, None, -9)), (0.18, chip(67, 0.2, 0.125, None, 11)), (0.36, chip(78, 0.35, 0.125, 0.15))])),
        "best": ("Coin", place(0.6, [(0, chip(83, 0.08)), (0.08, chip(88, 0.45, tau=0.14))])),
        "excellent": ("Gem", run([88, 91, 95], 0.05, 0.12, tau=0.06)),
        "good": ("Jump", chip(62, 0.18, 0.5, None, 12)),
        "book": ("Menu select", run([76, 76], 0.07, 0.05, duty=0.5)),
        "inaccuracy": ("Bump", run([57, 54], 0.1, 0.12, duty=0.5, tau=0.08)),
        "mistake": ("Hit", place(0.5, [(0, crunch(0.4, 0.09)), (0, chip(55, 0.35, 0.5, 0.12, -14) * 0.8)])),
        "miss": ("Empty shot", place(0.4, [(0, chip(86, 0.28, 0.125, None, -30) * 0.7)])),
        "blunder": ("Game over", place(1.6, [(0, run([67, 63, 60, 55], 0.17, 0.2, duty=0.5)), (0.72, low), (0.72, crunch(0.8, 0.22, 24) * 0.8)])),
        "checkmate": ("Boss defeated", place(2.0, [(0, crunch(0.5, 0.12, 20) * 0.7), (0.2, run([60, 64, 67, 72, 67, 72, 76, 79, 84], 0.09, 0.2, tau=0.2)), (1.05, chip(72, 0.8, 0.25, 0.35) * 0.6), (1.05, chip(76, 0.8, 0.25, 0.35) * 0.6)])),
        "draw": ("Insert coin", run([72, 67, 72, 67], 0.12, 0.1, duty=0.5)),
        "gameover": ("Power off", place(1.0, [(0, chip(64, 0.9, 0.5, 0.4, -36))])),
    }


# ---------- Medieval: lute (plucked string), horns, drums, church bells ----------
def lute(m, dur=0.9, damp=0.996):
    """Karplus-Strong plucked string."""
    period = max(2, int(SR / midi(m)))
    buf = lowpass(noise(period / SR + 0.001)[:period], 6000)
    out = np.empty(n_of(dur))
    for i in range(0, len(out), period):
        k = min(period, len(out) - i)
        out[i:i + k] = buf[:k]
        buf = damp * 0.5 * (buf + np.roll(buf, 1))
    return out / (np.max(np.abs(out)) or 1) * adsr(len(out), 0.001, 0, 1, 0.05)


def horn(m, dur, bright=1500):
    n = n_of(dur)
    vib = 1 + 0.006 * np.sin(2 * np.pi * 5 * t_axis(dur)) * np.linspace(0, 1, n)
    x = saw(midi(m) * vib, dur) + 0.7 * saw(midi(m) * 1.004 * vib, dur)
    return lowpass(x, bright) * adsr(n, 0.035, 0.08, 0.75, min(0.12, dur / 3)) * 0.6


def drum(f=95, dur=0.4, tau=0.12):
    n = n_of(dur)
    return sine(np.linspace(f, f * 0.55, n), dur) * expdecay(n, tau) + 0.3 * lowpass(noise(dur), 900) * expdecay(n, 0.02)


def clang(dur=0.7, tau=0.16):
    return sum(sine(f, dur) * a for f, a in [(1830, 1), (2710, .7), (3890, .6), (5320, .4)]) * expdecay(n_of(dur), tau) * 0.4 \
        + highpass(noise(dur), 4000) * expdecay(n_of(dur), 0.015) * 0.6


def medieval():
    return {
        "brilliant": ("Royal fanfare", place(1.7, [(0, horn(67, .14)), (.15, horn(67, .14)), (.3, horn(72, .2)), (.52, horn(76, .2)), (.74, horn(79, .85, 2200)), (.74, horn(72, .85)), (.74, horn(64, .85)), (.74, drum())])),
        "great": ("Sword draw", place(1.0, [(0, bandpass(noise(.3), 2500, 9000) * np.linspace(0, 1, n_of(.3)) ** 2 * .6), (.27, clang())])),
        "tricky": ("Jester's lute", place(1.3, [(i * .1, lute(m, .5)) for i, m in enumerate((69, 70, 73, 74, 70))] + [(.62, lute(76, .65))])),
        "best": ("Lute chord", place(1.1, [(i * .025, lute(m)) for i, m in enumerate((60, 67, 72, 76))])),
        "excellent": ("Lute pluck", place(.8, [(0, lute(72, .6)), (.1, lute(79, .7))])),
        "good": ("Tankard knock", drum(210, .2, .04)),
        "book": ("Old scroll", bandpass(noise(.5), 1200, 6000) * np.abs(np.sin(np.linspace(0, 9, n_of(.5)))) * expdecay(n_of(.5), .25)),
        "inaccuracy": ("Off-key lute", place(.9, [(0, lute(67, .5)), (.14, lute(66, .75)), (.15, lute(65, .75) * .7)])),
        "mistake": ("Dropped shield", place(1.1, [(0, clang(.6, .1)), (.22, clang(.4, .07) * .7), (.38, clang(.4, .06) * .5), (.5, clang(.4, .05) * .35), (0, drum(140))])),
        "miss": ("Arrow past", place(.7, [(0, bandpass(noise(.35), 1500, 6000) * np.sin(np.linspace(0, np.pi, n_of(.35))) ** 3), (.34, drum(260, .3, .05))])),
        "blunder": ("Castle falls", place(2.1, [(0, horn(58, .3, 900)), (.32, horn(57, .3, 900)), (.64, horn(51, .8, 800)), (.75, drum(70, .8, .3) * 1.3), (.8, lowpass(noise(1.2), 700) * expdecay(n_of(1.2), .35) * 1.3), (1.0, drum(85) * .8), (1.18, drum(75) * .6)])),
        "checkmate": ("The king is dead", place(2.6, [(0, bell(midi(48), 2.5, 1.5)), (0, drum(65, .8, .25)), (.7, horn(60, .3)), (1.0, horn(67, .3)), (1.3, horn(72, 1.1, 2000)), (1.3, horn(64, 1.1)), (1.3, drum(65, .8, .25))])),
        "draw": ("Truce bells", place(1.6, [(0, bell(midi(67), 1.1, .5)), (.45, bell(midi(67), 1.1, .5))])),
        "gameover": ("Gate closes", place(1.6, [(0, lowpass(saw(np.linspace(62, 48, n_of(.8)) * (1 + .1 * np.sin(2 * np.pi * 19 * t_axis(.8))), .8), 700) * adsr(n_of(.8), .1, .1, .7, .1) * .5), (.8, drum(60, .75, .22) * 1.3)])),
    }


# ---------- Horror: drones, clusters, heartbeats, reversed swells ----------
def cluster(ms, dur, cutoff=2500, a=0.01, r=0.3, trem=0):
    x = sum(saw(midi(m) * (1 + 0.004 * np.sin(2 * np.pi * (5 + i) * t_axis(dur))), dur) for i, m in enumerate(ms))
    return lowpass(x, cutoff) * adsr(n_of(dur), a, 0.05, 0.8, r) * (1 + trem * np.sin(2 * np.pi * 11 * t_axis(dur))) / len(ms)


def swell(x):
    return x[::-1]


def heart(f=62):
    return place(0.5, [(0, drum(f, .2, .06)), (.19, drum(f * .85, .25, .07) * .8)])


def box(m, dur=0.9):
    return (sine(midi(m), dur) + .35 * sine(midi(m) * 3.01, dur)) * expdecay(n_of(dur), .28) * adsr(n_of(dur), .002, 0, 1, .05)


def horror():
    return {
        "brilliant": ("Lightning", place(1.8, [(0, swell(highpass(noise(.35), 2500) * expdecay(n_of(.35), .08)) * .5), (.35, highpass(noise(.25), 1500) * expdecay(n_of(.25), .04)), (.36, lowpass(noise(1.4), 260) * expdecay(n_of(1.4), .4) * 3), (.36, cluster((72, 76, 79, 84), 1.2, 3500) * .5)])),
        "great": ("Music box", place(1.4, [(i * .13, box(m)) for i, m in enumerate((76, 79, 84, 83))])),
        "tricky": ("Whisper", place(1.4, [(0, bandpass(noise(1.0), 1800, 5200) * (np.abs(np.sin(np.linspace(0, 15, n_of(1.0)))) ** 2) * adsr(n_of(1.0), .1, .1, .8, .3)), (.5, box(82) * .5), (.62, box(76) * .5)])),
        "best": ("Glass", place(.9, [(0, bell(midi(91), .8, .3)), (.02, bell(midi(92), .8, .25) * .4)])),
        "excellent": ("Drip", place(.5, [(0, sine(np.linspace(700, 1500, n_of(.09)), .09) * expdecay(n_of(.09), .03)), (.16, sine(np.linspace(600, 1300, n_of(.09)), .09) * expdecay(n_of(.09), .03) * .4)])),
        "good": ("Heartbeat", heart()),
        "book": ("Creaky page", lowpass(saw(np.linspace(70, 130, n_of(.5)), .5) * noise(.5), 3000) * np.sin(np.linspace(0, np.pi, n_of(.5)))),
        "inaccuracy": ("Floorboard", bandpass(saw(np.concatenate([np.linspace(90, 150, n_of(.3)), np.linspace(150, 70, n_of(.3))]), .6), 500, 2600) * adsr(n_of(.6), .05, .1, .7, .2)),
        "mistake": ("Violin sting", cluster((74, 75, 80), .7, 4500, .004, .4)),
        "miss": ("Ghost passes", place(1.0, [(0, sine(midi(72 + 5 * np.sin(np.linspace(0, np.pi, n_of(.9)))) * (1 + .02 * np.sin(2 * np.pi * 6 * t_axis(.9))), .9) * np.sin(np.linspace(0, np.pi, n_of(.9))) * .7), (0, bandpass(noise(.9), 500, 1800) * np.sin(np.linspace(0, np.pi, n_of(.9))) ** 2 * .5)])),
        "blunder": ("Jump scare", place(2.0, [(0, swell(cluster((50, 51, 57), .45, 1500, .01, .3)) * np.linspace(.1, 1, n_of(.45))), (.45, cluster((68, 69, 74, 75, 81), 1.1, 6000, .002, .6, .3) * 1.6), (.45, drum(55, 1.0, .3) * 1.4)])),
        "checkmate": ("Funeral bell", place(2.7, [(0, bell(midi(41), 2.6, 1.6)), (0, bell(midi(42), 2.6, 1.3) * .5), (.3, cluster((29, 36), 2.2, 350, .5, .8) * .7)])),
        "draw": ("Clock ticks", place(1.5, [(i * .33, sine(2100 if i % 2 else 1600, .06) * expdecay(n_of(.06), .01)) for i in range(4)])),
        "gameover": ("Last breath", place(1.9, [(0, bandpass(noise(1.4), 400, 1500) * np.sin(np.linspace(0, np.pi, n_of(1.4))) ** 2), (.9, heart() * .8), (0, cluster((33, 39), 1.8, 300, .4, .7) * .5)])),
    }


# ---------- Checkmate finishers: the king is hit at 0.7 s, as in lib/finishers.js ----------
def finisher_sounds():
    bang = place(1.3, [(0, noise(.5) * expdecay(n_of(.5), .05) * 1.2), (0, drum(120, .5, .13) * 1.4), (0, lowpass(noise(1.3), 900) * expdecay(n_of(1.3), .28) * .9)])
    click = highpass(noise(.05), 2500) * expdecay(n_of(.05), .008)
    whoosh = bandpass(noise(.35), 500, 3500) * np.linspace(0, 1, n_of(.35)) ** 2
    rise = sine(np.linspace(180, 1400, n_of(.6)), .6) * np.linspace(.05, .5, n_of(.6))
    return [
        ("pistol", "Pistol", "classic", place(2.0, [(.36, click * .5), (.45, click * .6), (.7, bang), (1.2, drum(150, .3, .06) * .5)])),
        ("laser", "Laser ship", "arcade", place(1.7, [(.05, rise), (.6, chip(96, .4, .25, .2, -40)), (.7, crunch(.9, .2, 16))])),
        ("axe", "Battle axe", "medieval", place(1.7, [(.33, whoosh * .7), (.7, clang(.7, .12) * .8), (.7, drum(110, .5, .12) * 1.3), (1.2, drum(170, .3, .05) * .5)])),
        ("void", "Dragged into the void", "horror", place(2.0, [(0, swell(cluster((33, 39, 40), .7, 900, .01, .5)) * 1.1), (.7, drum(50, 1.0, .35) * 1.4), (.7, sine(np.linspace(420, 60, n_of(.9)), .9) * expdecay(n_of(.9), .5) * .4)])),
    ]


def main():
    packs = [{"id": "classic", "name": "Classic", "sounds": {
        t: [{"file": f"{t}-{i}.mp3", "label": label} for i, (label, _) in enumerate(v, 1)] for t, v in SOUNDS.items()}}]
    for pack_id, name, build in (("arcade", "Arcade", arcade), ("medieval", "Medieval", medieval), ("horror", "Horror", horror)):
        sounds = {}
        made = build()
        for move_type in SOUNDS:
            label, x = made[move_type]
            file = f"{pack_id}-{move_type}.mp3"
            write_mp3(finish(x, peak=0.55 if pack_id == "arcade" else 0.85), os.path.join(OUT, file))
            sounds[move_type] = [{"file": file, "label": label}]
        packs.append({"id": pack_id, "name": name, "sounds": sounds})
    from move_sounds import add  # it uses the building blocks of this file
    add(packs)
    finishers = []
    for finisher_id, name, pack_id, x in finisher_sounds():
        file = f"finisher-{finisher_id}.mp3"
        write_mp3(finish(x), os.path.join(OUT, file))
        finishers.append({"id": finisher_id, "name": name, "pack": pack_id, "file": file})
    with open(os.path.join(OUT, "index.json"), "w", encoding="utf-8") as f:
        json.dump({"packs": packs, "finishers": finishers}, f, indent=2)
        f.write("\n")
    print("wrote", sum(len(v) for p in packs[1:] for v in p["sounds"].values()), "sounds and index.json")


if __name__ == "__main__":
    main()

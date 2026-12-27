"""Deterministic original mono instruments. No external samples or dependencies."""
from array import array
from math import exp, sin, tau
from pathlib import Path
from random import Random
import sys
import wave

RATE = 44100
BEAT = .4
rng = Random(23)


def track(seconds):
    return [0.] * round(seconds * RATE)


def hz(note):
    return 440 * 2 ** ((note - 69) / 12)


def strike(out, start, freq, gain, length, decay, partials, glide=0, noise=0):
    # Fold decays over the downbeat. In particular, do not fade out the loop.
    offset = round(start * RATE)
    for i in range(round(length * RATE)):
        t = i / RATE
        phase = tau * (freq * t + glide * t * t / 2)
        tone = sin(phase)
        for ratio, weight, damp in partials:
            tone += weight * sin(phase * ratio) * exp(-damp * t)
        if noise:
            tone += rng.uniform(-noise, noise) * exp(-75 * t)
        env = min(1, t * 500, (length - t) * 95) * exp(-decay * t)
        out[(offset + i) % len(out)] += tone * gain * env


def save(name, out, level=.78):
    scale = level * 32767 / max(map(abs, out))
    samples = array("h", (round(x * scale) for x in out))
    if sys.byteorder != 'little':
        samples.byteswap()
    with wave.open(str(Path(__file__).with_name(name + ".wav")), "wb") as f:
        f.setparams((1, 2, RATE, 0, "NONE", ""))
        f.writeframes(samples.tobytes())


wood = [(4.01, .36, 21), (9.12, .15, 44)]
chime = [(2.01, .36, 3), (2.73, .2, 5), (5.42, .1, 12)]
brass = [(2, .52, 2), (3, .32, 3), (4, .19, 5), (5, .12, 6)]
tick = track(.12)
strike(tick, 0, 1130, 1, .12, 41, wood, noise=.18)
save('tick', tick, .52)
skip = track(.19)
strike(skip, 0, 625, 1, .19, 12, [(2, .22, 8)], glide=-2680, noise=.1)
save('skip', skip, .57)
win = track(.56)
for i, note in enumerate((72, 76, 79, 86)):
    strike(win, i * .058, hz(note), 1, .38, 10, wood)
save('win', win)
bell = track(1.24)
for i, note in enumerate((76, 83, 88)):
    strike(bell, i * .16, hz(note), 1, .92, 4.8, chime)
save('bell', bell)
fanfare = track(1.72)
for start, length, notes in [(0, .14, (55, 67)), (.17, .14, (59, 74)),
                             (.34, .28, (62, 71, 78)), (.68, 1, (55, 62, 71, 79))]:
    for note in notes:
        strike(fanfare, start, hz(note), 1, length, 2.7, brass)
    strike(fanfare, start, 149, .8, .16, 19, wood, -555, .6)
save('fanfare', fanfare)

# Eight bars, 150 bpm. Hand drum, hollow bass and staggered marimba answers.
party = track(32 * BEAT)
bars = [
    (48, [76, 79, 81, 74, 76]), (45, [72, 76, 79, 83, 81]),
    (41, [77, 81, 84, 79, 76]), (43, [74, 71, 79, 81, 74]),
    (48, [79, 76, 84, 83, 79]), (40, [71, 76, 79, 74, 71]),
    (41, [69, 72, 77, 76, 81]), (43, [79, 74, 71, 69, 74]),
]
for bar, (root, melody) in enumerate(bars):
    base = bar * 4 * BEAT
    for step, note in zip([0, .54, 1.5, 2.52, 3 + .5 * (bar % 2)], melody):
        strike(party, base + step * BEAT, hz(note), .57, .61, 8, wood)
    for step in (0, 2.5):
        strike(party, base + step * BEAT, hz(root), .72, .72, 6, [(2, .28, 4)])
    for step in (0, 1.5, 2, 3.54):
        slap = step % 1 != 0
        strike(party, base + step * BEAT, 325 if slap else 172, .32 if slap else .52,
               .18, 21, [(1.56, .41, 18)], -589, .78 if slap else .24)
save('bgm_party', party, .43)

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

streak = track(.62)
for i, note in enumerate((72, 76, 79, 83, 86, 91)):
    start = i * .049
    strike(streak, start, hz(note), .73, .36, 9, chime)
    strike(streak, start + .008, hz(note - 12), .46, .16 if i < 5 else .36, 8, brass)
save('streak', streak, .8)


def rustle(out, start, gain, length, clap=False):
    # Shape white noise into a band of palm noise or a high, dry seed rattle.
    offset = round(start * RATE)
    low = high = 0.
    for i in range(round(length * RATE)):
        t = i / RATE
        x = rng.uniform(-1, 1)
        low += (.13 if clap else .73) * (x - low)
        high += (.58 if clap else 1.) * (x - high)
        env = min(1, t * 800, (length - t) * 240) * exp(-4 * t / length)
        out[(offset + i) % len(out)] += (high - low) * gain * env


# Sixteen bars at 150 bpm. Each voicing doubles as the ukulele strum order.
# The second phrase moves up to the IV, answering short calls with longer runs.
bars = [
    (48, (64, 67, 69, 72), (76, 79, 81, 74, 76)),
    (45, (64, 67, 69, 72), (72, 76, 79, 83, 81)),
    (41, (65, 69, 72, 76), (77, 81, 84, 79, 76)),
    (43, (62, 67, 71, 74), (74, 71, 79, 81, 74)),
    (48, (64, 67, 69, 72), (79, 76, 84, 83, 79)),
    (40, (64, 67, 71, 74), (71, 76, 79, 74, 71)),
    (41, (65, 69, 72, 76), (69, 72, 77, 76, 81)),
    (43, (65, 67, 71, 74), (79, 74, 71, 69, 74)),
    (41, (65, 69, 72, 74), (84, 81, 77, 79)),
    (43, (62, 67, 71, 76), (83, 86, 83, 81, 79, 74)),
    (40, (64, 67, 71, 74), (79, 83, 86, 83)),
    (45, (64, 67, 69, 72), (84, 81, 76, 79, 81, 72)),
    (38, (62, 65, 69, 72), (77, 74, 81, 84)),
    (43, (65, 67, 71, 74), (83, 79, 74, 77, 79, 83)),
    (48, (64, 67, 69, 72), (84, 79, 76, 72)),
    (43, (62, 65, 67, 71), (74, 79, 83, 81, 74, 71)),
]
party = track(len(bars) * 4 * BEAT)
strings = [(2, .46, 9), (3, .18, 13), (4.01, .09, 19)]
bass = [(2, .57, 4), (3, .25, 9), (4, .12, 16)]
for bar, (root, chord, melody) in enumerate(bars):
    base = bar * 4 * BEAT
    if bar < 8:
        steps = (0, .54, 1.5, 2.52, 3 + .5 * (bar % 2))
    elif bar % 2:
        steps = (0, .54, 1, 1.54, 2.25, 3.54)
    else:
        steps = (0, 1.25, 2, 2.54)
    for step, note in zip(steps, melody):
        start = base + step * BEAT
        gain = .62 if step == 0 else .48
        strike(party, start, hz(note), gain, .66, 7.5, wood, noise=.04)
        strike(party, start + .3, hz(note), gain * .09, .45, 10, wood)
    approach = bars[(bar + 1) % len(bars)][0] - 1
    for step, note, length in [(0, root, .54), (1.54, root+7, .15),
                               (2, root+12 if bar % 2 else root, .44), (3.54, approach, .18)]:
        strike(party, base + BEAT * step, hz(note), .57, length, 5, bass, glide=-3, noise=.07)
    for step in ((.54, 1.54, 3) if bar % 4 == 3 else (.54, 2.54)):
        for i, note in enumerate(chord):
            strike(party, base + BEAT * step + i * .009, hz(note), .17, .26, 10, strings, noise=.09)
    for step in (0, 2):
        strike(party, base + BEAT * step, 132, .46, .17, 22, wood, glide=-495)
    for step in (1, 3):
        start = base + step * BEAT
        for lag, gain in ((-.012, .35), (0, .57), (.016, .39)):
            rustle(party, start + lag, gain, .105, clap=True)
    for i in range(8):
        start = base + BEAT * (i / 2 + .035 * (i % 2))
        rustle(party, start, .32 if i % 2 else .17, .086)
        if bar % 4 == 3 and i >= 6:
            rustle(party, start + .1, .26, .06)
save('bgm_party', party, .52)

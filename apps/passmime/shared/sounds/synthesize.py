"""Offline one-shot instrument effects. Mono PCM, 44.1 kHz."""
import math
from pathlib import Path
import struct
import wave

for name, pitch, length, decay in [
    ("tick", 1040, .105, 48), ("win", 784, .43, 9),
    ("skip", 360, .15, 31), ("bell", 880, .96, 5)
]:
    with wave.open(str(Path(__file__).with_name(name + ".wav")), "wb") as f:
        f.setparams((1, 2, 44100, 0, "NONE", ""))
        frames = bytearray()
        for i in range(int(length * 44100)):
            t = i / 44100
            phase = math.tau * pitch * t
            partial = 2.71 if name == "bell" else 4.02 if name == "win" else 1.64
            sample = math.sin(phase) + .38 * math.sin(partial * phase) * math.exp(-16*t)
            envelope = min(1, t*800, (length-t)*140) * math.exp(-decay*t)
            frames.extend(struct.pack("<h", int(sample * envelope * 19500)))
        f.writeframes(frames)

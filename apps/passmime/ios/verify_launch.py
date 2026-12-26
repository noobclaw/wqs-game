"""Check actual iOS launch pixels. Use macOS ImageIO via sips, no pip dependencies."""
import struct
import subprocess
import sys
import tempfile
from collections import Counter
from pathlib import Path


def check(pixels):
    counts = Counter(tuple(c // 32 for c in pixel) for pixel in pixels)
    buckets = sum(n >= 12 for n in counts.values())
    colored = sum(max(p)-min(p) >= 42 and max(p) > 96 for p in pixels)
    print(f"{buckets} significant buckets, {colored} colored pixels")
    if buckets < 8 or colored < 400 or max(counts.values()) >= len(pixels)*0.96:
        raise ValueError("Blank or nearly solid app viewport")


def sample(source):
    with tempfile.TemporaryDirectory() as folder:
        target = Path(folder) / "sample.bmp"
        subprocess.run(["sips", "-s", "format", "bmp", "-z", "320", "180", source,
                        "--out", str(target)], check=True, stdout=subprocess.DEVNULL)
        raw = target.read_bytes()
    offset, = struct.unpack_from("<I", raw, 10)
    w, h, planes, bits = struct.unpack_from("<iiHH", raw, 18)
    if raw[:2] != b"BM" or w != 180 or abs(h) != 320 or planes != 1 or bits not in (24, 32):
        raise ValueError("Unexpected sample format")
    # Crop out the system status bar, clock and home indicator.
    stride = bits // 8
    return [raw[i:i+3] for y in range(40, 280) for x in range(9, 171)
            for i in [offset + (y*w+x)*stride]]


if __name__ == "__main__":
    check(sample(sys.argv[1]))

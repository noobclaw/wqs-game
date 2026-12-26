"""Reject empty, solid, monochrome, and almost-blank UI captures."""
import sys
from collections import Counter
from PIL import Image

with Image.open(sys.argv[1]) as image:
    if min(image.size) < 320:
        raise ValueError("Unexpected screen size")
    rgb = image.convert("RGB").resize((120, 200))
    pixels = list(rgb.getdata())
    colors = Counter((r // 16, g // 16, b // 16) for r, g, b in pixels)
    if len(colors) < 60 or colors.most_common(1)[0][1] > len(pixels) * .85:
        raise ValueError("Blank or solid screen")
    greens = sum(g > r + 8 and g > b + 4 for r,g,b in pixels)
    warm = sum(r > g + 12 and g > b + 8 for r,g,b in pixels)
    if min(greens, warm) < 180:
        raise ValueError("Missing workshop colors")
    print(sys.argv[1], image.size, len(colors), greens, warm)

"""Check the portrait launch screenshot against FairPip's coast.svg and home UI."""
import sys
from PIL import Image, ImageStat


def verify(image):
    if image.height <= image.width or image.width < 300:
        raise ValueError("expected a portrait iPhone screenshot")
    image = image.convert("RGB").resize((180, 320))
    if ImageStat.Stat(image.convert("L")).stddev[0] < 25:
        raise ValueError("blank or low contrast launch screen")

    def fraction(box, predicate):
        region = image.crop(box)
        return sum(predicate(*pixel) for pixel in region.getdata()) / (region.width * region.height)

    def teal(r, g, b):
        return g > 60 and g - r > 25 and b - r > 25 and abs(b - g) < 50

    def sun(r, g, b):
        return r > 225 and g > 192 and 116 < b < 195 and g - b > 36

    def walnut(r, g, b):
        return r < 120 and r > g > b

    # Inside and outside the arch, the golden sun on its right, then the
    # ivory dice, title lettering and teal main action below the scene.
    samples = [
        ("sky", (55, 51, 89, 96), teal, .16),
        ("sun", (87, 66, 136, 142), sun, .08),
        ("arch edges", (0, 50, 26, 93), walnut, .55),
        ("sea", (55, 97, 151, 150), teal, .06),
        ("dice", (66, 117, 122, 197), lambda r,g,b: min(r,g,b) > 194, .035),
        ("title", (30, 161, 150, 252), lambda r,g,b: r > 220 and g > 175 and b > 120, .035),
        ("play button", (23, 211, 157, 294), teal, .085),
    ]
    ratios = {name: round(fraction(box, test), 4) for name, box, test, _ in samples}
    missing = [name for name, _, _, minimum in samples if ratios[name] < minimum]
    if missing:
        raise ValueError(f"missing {missing}, measured {ratios}")
    return ratios


if __name__ == "__main__":
    try:
        with Image.open(sys.argv[1]) as screenshot:
            print("FairPip home detected", verify(screenshot))
    except (ValueError, OSError) as error:
        sys.exit(f"Launch check failed: {error}")

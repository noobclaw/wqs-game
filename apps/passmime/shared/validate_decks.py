"""Run from any directory. All checks run even with python -O."""
import json
import re
import struct
import wave
import unicodedata
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LANGS = "en zh-Hans zh-Hant ja ko de fr es pt-BR it ar".split()
QUALS = ["", "-b+zh+Hans", "-b+zh+Hant", "-ja", "-ko", "-de", "-fr", "-es", "-pt-rBR", "-it", "-ar"]
DECKS = "animals food sports movies music travel feelings space".split()


def require(condition, message):
    if not condition:
        raise ValueError(message)


def distinct(pairs):
    pairs = list(pairs)
    result = dict(pairs)
    require(len(result) == len(pairs), f"Duplicate key in {pairs}")
    return result


def clean(value):
    require(isinstance(value, str) and value.strip() == value and value, repr(value))
    require(not re.search(r"\?{2,}|�|□|\b(?:TBD|FIXME|placeholder|null|lorem)\b|^todo$|(?-i:TODO)|[%{}]|^[-. …]+$", value, re.I), value)
    require(any(c.isalpha() for c in value), value)
    return unicodedata.normalize("NFKC", value).casefold()


def validate():
    data = json.loads((ROOT / "shared/decks/decks.json").read_text(), object_pairs_hook=distinct)
    require(data["schemaVersion"] == 1 and [d["id"] for d in data["decks"]] == DECKS, "schema or deck order")
    all_words = {lang: set() for lang in LANGS}
    total = 0
    for i, deck in enumerate(data["decks"]):
        words = deck["words"]
        require(deck["free"] is (i < 3) and len(words) >= 120, deck["id"])
        for word in words:
            require(set(word) == set(LANGS), word)
        for lang in LANGS:
            unique = {clean(w[lang]) for w in words}
            require(len(unique) == len(words), f'{deck["id"]} {lang} duplicate')
            require(not all_words[lang].intersection(unique), f"Repeated clue across decks for {lang}")
            all_words[lang].update(unique)
        total += len(words)
    keys = set()
    label_file = ROOT / "android/app/src/main/java/com/wqs/passmime/Labels.kt"
    labels = distinct(re.findall(r'"(\w+)" to R.string.pm_(\w+)', label_file.read_text()))
    for lang, suffix in zip(LANGS, QUALS):
        ios = ROOT / f"ios/App/{lang}.lproj/Localizable.strings"
        android = ROOT / f"android/app/src/main/res/values{suffix}/strings.xml"
        strings = distinct(re.fullmatch(r'"(\w+)" = "([^"]*)";', line).groups() for line in ios.read_text().splitlines())
        nodes = ET.parse(android).getroot()
        require(all(n.tag == "string" and n.attrib["name"].startswith("pm_") for n in nodes), android)
        values = distinct((n.attrib["name"][3:], n.text) for n in nodes)
        if lang == "en":
            keys = set(strings)
            require(labels == {k:k for k in keys}, "Compose label map")
            require(len(keys) == 74 and set(DECKS) <= keys, "UI key count")
        require(set(strings) == keys and strings == values, f"UI mismatch {lang}")
        for key, value in strings.items():
            require(clean(value) != key + "_placeholder", key)
    print(f"PASS 8 decks × 11 locales: {total} prompts, {total * len(LANGS)} translations, 0 duplicates")
    print(f"PASS iOS + Android: {len(keys)} keys × 11 locales each, 100% parity, 0 placeholders")


def assets():
    icon = (ROOT / "design/icon_a_masks.png").read_bytes()
    require(struct.unpack(">IIBB", icon[16:26]) == (1024, 1024, 8, 2), "Icon must be RGB")
    for name in ["ios/App/Assets.xcassets/AppIcon.appiconset/icon_a_masks.png",
                 "android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png"]:
        require((ROOT / name).read_bytes() == icon, name)
    for name in DECKS + ["star", "masks"]:
        png = (ROOT / f"design/badges/{name}.png").read_bytes()
        require(struct.unpack(">IIBB", png[16:26]) == (512, 512, 8, 6), name)
    for sound in ["tick", "win", "skip", "bell"]:
        with wave.open(str(ROOT / f"shared/sounds/{sound}.wav")) as wav:
            require(wav.getframerate() == 44100 and any(wav.readframes(wav.getnframes())), sound)
    print("PASS identical RGB icons, 10 RGBA badges, 4 PCM effects")


if __name__ == "__main__":
    validate()
    assets()

"""Run from any directory. All checks run even with python -O."""
import hashlib
import json
import zlib
import re
import struct
import wave
import unicodedata
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LANGS = "en zh-Hans zh-Hant ja ko de fr es pt-BR it ar".split()
QUALS = ["", "-b+zh+Hans", "-b+zh+Hant", "-ja", "-ko", "-de", "-fr", "-es", "-pt-rBR", "-it", "-ar"]
DECKS = "animals food sports awkward movies music travel feelings space history professions inventions nature festivals kitchen school fantasy impressions".split()


def require(condition, message):
    if not condition:
        raise ValueError(message)


def distinct(pairs):
    pairs = list(pairs)
    result = dict(pairs)
    require(len(result) == len(pairs), f"Duplicate key in {pairs}")
    return result


# Fingerprints keep restricted names out of distributable text. Compare normalized
# words and short phrases. This is a finite review list, not a rights determination.
RESTRICTED = {
    "00a41bed0b6b83390af3b29c", "01141103a4a84d5c71f95a9c", "04c3d6c3d0f82529ee2bb4d4",
    "08bb42a30ca57f3455e11ac7", "0f43481527f435e70e5abec0", "13ed070478ef62c3a7baa36c",
    "144e505a35066787bb08607b", "15065d771f7c8746bd30c125", "1532e76dbe9d43d0dea98c33",
    "1588e50dc811a29cf8b057a9", "1645e59ce27f63eb60160b19", "241c1e30ed886aa4a8f42480",
    "241e6cad9afce57afc665711", "24e6654bfd1ab85bebb1f721", "25e52f9270e3bdbfa1364b3f",
    "2b78da3dc866654e6ea7cb2f", "31997aef76056cbfed98fd7b", "32ca85b0e37475346a8d5ce3",
    "34a533dfd7273a9bb03656b3", "38868dc905f4d6d6de71dc05", "3a0e043b83a42f562b13f50b",
    "3d59f7548e1af2151b641350", "3d60950285c9cf6676d83b97", "3f75171a0b09eb48f1a27f3f",
    "42ee150e0f7c475178a78cf3", "43999461d22f67840fcd9b88", "44de3ed43a38bbf73a9e4d5e",
    "47300d32f6ae9f0b62bf2d95", "507b8f98c388371842f7d0b5", "5330e8f20aac22d5c299072d",
    "53d2cfc42ff7ed8383d79dcf", "56a3ed9f826d2e56667f1219", "5beeafeac2e27eae5d4ba625",
    "5d702eb07928ed7b84626b77", "5dd95c98aff2e783a09348f6", "5ede56738376a8c53a7c99bf",
    "60311a83e6e5058880ede5bf", "64168e1ca791c61b674253d3", "6754cdb188cf7741d0e00d61",
    "6d782b11ecc4b2eafdec82ca", "6efced6a7e04d1137ae7e833", "7358bd4ec877e1b622397ab4",
    "73ab5b27de35a0f57fab24b4", "73cd1b16c4fb83061ad18a0b", "73f6db6894b8b410ef632e0e",
    "741cba9db3f5736c87293b67", "777e866794ddee8df038cd27", "7975b4132aaa77d75069a5d2",
    "7b16d49457004fdad094207a", "846f6a76ffc111552f1c9ca3", "8a1718ee736f769f7148649c",
    "8a88c3240eb64ff7c927fe71", "968e2d5b08687bf42997461c", "9970626666560a32465d4ce1",
    "9fbf261b62c1d7c00db73afb", "a95f7ccb200c8f804da164f9", "afe34770c6a861a83bc9d8c4",
    "b00ef262afae566b51f74012", "b123a49b8c8b17bbd90f65a6", "b2983a2d3a248e60ccbdbd19",
    "bbdefa2950f49882f295b128", "c00050686b547437d05d9ab7", "c0a4942143e872cd1ae29fc7",
    "c652649297eb6abdec4298e2", "cbc62794911ff31b2864ecd3", "d944bfb18e1258bfa8deb600",
    "e4586e1cdc0800779fe608fc", "e6fe96f0c6ff73eda6038dde", "e82f09e8fba98f9f7f024479",
    "eaa2bded32cc585d3f37c531", "f0e2e750791171b0391b682e", "f2e5d762060797916b7d886c",
    "fc3021c3e715e03cef915771", "fce41cf0036529bd2c0d7fd9", "ffc69a0482867d75d151d78e",
}
SCRIPTS = {"ar": "[ء-ي]", "ja": "[ぁ-ヿ一-鿿]", "ko": "[가-힣]",
           "zh-Hans": "[一-鿿]", "zh-Hant": "[一-鿿]"}


def clean(value, lang):
    require(isinstance(value, str) and value.strip() == value and value, repr(value))
    require(not re.search(r"\?{2,}|�|□|\b(?:TBD|FIXME|placeholder|null|lorem)\b|^todo$|(?-i:TODO)|[%{}]|^[-. …]+$", value, re.I), value)
    require(any(c.isalpha() for c in value), value)
    require(not any(unicodedata.category(c).startswith("C") for c in value), repr(value))
    require(re.search(SCRIPTS.get(lang, "[a-zA-ZÀ-ž]"), value), f"{lang} script: {value}")
    if lang == "ar":
        require(all(unicodedata.bidirectional(c) == "AL" for c in value if c.isalpha()), value)
    folded = " ".join(unicodedata.normalize("NFKC", value).casefold().split())
    require(not re.search(r"^(?:(?:word|answer)[_ #0-9-]+|test|sample|example|item|prompt|xxx|n/a|temp|占位符|示例|待翻译|未翻訳|مثال)[_ #0-9-]*$", folded), value)
    plain = "".join(c for c in unicodedata.normalize("NFKD", folded) if not unicodedata.combining(c))
    tokens = re.findall(r"[^\W_]+", plain)
    for i in range(len(tokens)):
        for end in range(i+1, min(len(tokens), i+3)+1):
            phrase = " ".join(tokens[i:end])
            require(hashlib.sha256(phrase.encode()).hexdigest()[:24] not in RESTRICTED,
                    f"Restricted term in {lang}: {value}")
    return folded


def identical(source, android_folder):
    raw = (ROOT / source).read_bytes()
    for directory in ["ios/App/Resources", "android/app/src/main/" + android_folder]:
        path = ROOT / directory / Path(source).name
        require(path.read_bytes() == raw, f"Stale copy {path}")
    return raw


def validate():
    data = json.loads(identical("shared/decks/decks.json", "assets"), object_pairs_hook=distinct)
    require(data["schemaVersion"] == 1 and [d["id"] for d in data["decks"]] == DECKS, "schema or deck order")
    all_words = {lang: set() for lang in LANGS}
    total = forbidden = 0
    for i, deck in enumerate(data["decks"]):
        words = deck["words"]
        require(deck["free"] is (i < 4) and len(words) == 120, deck["id"])
        for index, word in enumerate(words):
            where = f"{deck['id']}[{index}]"
            require(set(word) == set(LANGS) | {"taboo"}, where)
            require(isinstance(word["taboo"], dict) and set(word["taboo"]) == set(LANGS), where)
            for lang in LANGS:
                answer = clean(word[lang], lang)
                require(answer not in all_words[lang], f"{where} {lang} duplicate {answer}")
                all_words[lang].add(answer)
                hints = word["taboo"][lang]
                require(isinstance(hints, list) and len(hints) == 2, f"{where} {lang} taboo")
                forbidden += len(hints)
                require(len({answer, *(clean(h, lang) for h in hints)}) == 3,
                        f"{where} {lang} repeated taboo {hints}")
        total += len(words)
    require(total == 2160 and sum(map(len, all_words.values())) == 23760 and forbidden == 47520, total)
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
            require(len(keys) == 96 and set(DECKS + "streak on_fire taboo forbidden taboo_help kids party_music reduce_motion end_round classic extra lightning catalog".split()) <= keys, "UI key count")
        require(set(strings) == keys and strings == values, f"UI mismatch {lang}")
        for key, value in strings.items():
            require(clean(value, lang) != key + "_placeholder", key)
    print(f"PASS 18 decks × 11 locales: {total} prompts, {total * len(LANGS)} translations, {forbidden:,} forbidden words, 0 duplicate answers")
    print(f"PASS iOS + Android: {len(keys)} keys × 11 locales each, 100% parity, 0 placeholders")


def assets():
    icon = (ROOT / "design/icon_a_masks.png").read_bytes()
    require(struct.unpack(">IIBB", icon[16:26]) == (1024, 1024, 8, 2), "Icon must be RGB")
    for name in ["ios/App/Assets.xcassets/AppIcon.appiconset/icon_a_masks.png",
                 "android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png"]:
        require((ROOT / name).read_bytes() == icon, name)
    badges = set()
    for name in DECKS + ["star", "masks"]:
        png = identical(f"design/badges/{name}.png", "res/drawable-nodpi")
        require(png.startswith(b"\x89PNG\r\n\x1a\n"), name)
        require(struct.unpack(">IIBB", png[16:26]) == (512, 512, 8, 6), name)
        offset, compressed = 8, bytearray()
        while offset < len(png):
            count, tag = struct.unpack_from(">I4s", png, offset)
            chunk = png[offset+4:offset+8+count]
            offset += 12 + count
            require(zlib.crc32(chunk) == struct.unpack_from(">I", png, offset-4)[0], name)
            if tag == b"IDAT":
                compressed.extend(chunk[4:])
        raw = zlib.decompress(compressed)
        require(tag == b"IEND" and len(raw) == 512 * 2049 and len(set(raw)) > 32, name)
        badges.add(hashlib.sha256(raw).digest())
    require(len(badges) == 20, "Repeated badge")
    identical("design/badges/linen.png", "res/drawable-nodpi")
    sounds = set()
    for sound in ["tick", "win", "streak", "skip", "bell", "fanfare", "bgm_party"]:
        source = f"shared/sounds/{sound}.wav"
        size = len(identical(source, "assets"))
        with wave.open(str(ROOT / source)) as wav:
            require(wav.getparams()[:3] == (1, 2, 44100) and wav.getcomptype() == "NONE", sound)
            frames = wav.readframes(wav.getnframes())
            require(len(frames) == 2 * wav.getnframes() and len(set(frames)) > 32, sound)
            sounds.add(hashlib.sha256(frames).digest())
            if sound == "bgm_party":
                require(22 <= wav.getnframes()/44100 <= 28 and size <= 2500000, sound)
            elif sound == "streak":
                require(.58 <= wav.getnframes()/44100 <= .66, sound)
    require(len(sounds) == 7, "Repeated audio")
    print("PASS identical native resources, RGB icons, 20 RGBA badges, 7 PCM tracks at 44.1 kHz")


if __name__ == "__main__":
    validate()
    assets()

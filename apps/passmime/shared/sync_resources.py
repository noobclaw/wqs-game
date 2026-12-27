"""Copy original runtime assets into both native targets after editing or rendering."""
from pathlib import Path
from shutil import copyfile

ROOT = Path(__file__).resolve().parents[1]
IOS = ROOT / "ios/App/Resources"
ANDROID = ROOT / "android/app/src/main"


def targets(source):
    folder = "res/drawable-nodpi" if source.suffix == ".png" else "assets"
    return IOS / source.name, ANDROID / folder / source.name


if __name__ == "__main__":
    for source in [ROOT / "shared/decks/decks.json", *ROOT.glob("design/badges/*.png"),
                   *ROOT.glob("shared/sounds/*.wav")]:
        for dst in targets(source):
            dst.parent.mkdir(parents=True, exist_ok=True)
            copyfile(source, dst)

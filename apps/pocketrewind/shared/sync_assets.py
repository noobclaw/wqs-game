"""Mirror the complete offline app. Only the two generated www trees are pruned."""
from pathlib import Path
import shutil

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / 'web'
IOS = ROOT / 'ios/PocketRewind'
ANDROID = ROOT / 'android/app/src/main'
BUNDLES = [IOS / 'Resources/www', ANDROID / 'assets/www']
SOURCE_ICON = ROOT / 'design/icon_a_cassette_wrench.png'
ICONS = [IOS / 'Assets.xcassets/AppIcon.appiconset/AppIcon.png',
         ANDROID / 'res/mipmap-nodpi/ic_launcher.png']
IGNORE = {'.DS_Store', 'node_modules', 'test-results', 'build', '__pycache__', '.cache', '.gradle', 'DerivedData'}


def files(folder):
    for path in folder.rglob('*'):
        relative = path.relative_to(folder)
        if IGNORE.intersection(relative.parts):
            continue
        if path.is_symlink():
            raise ValueError(f'Unsupported symlink {path}')
        if path.is_file():
            yield relative


if __name__ == '__main__':
    paths = set(files(WEB))
    if Path('index.html') not in paths:
        raise ValueError('Missing web source')
    for bundle in BUNDLES:
        bundle.mkdir(parents=True, exist_ok=True)
        for extra in set(files(bundle)) - paths:
            (bundle / extra).unlink()
        for path in paths:
            destination = bundle / path
            destination.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(WEB / path, destination)
        print(bundle, len(paths))
    for destination in ICONS:
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(SOURCE_ICON, destination)

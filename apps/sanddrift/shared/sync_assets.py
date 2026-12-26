#!/usr/bin/env python3
"""Rebuild only the offline distribution trees, with no test or tool files."""
from pathlib import Path
from shutil import copyfile, rmtree
import subprocess

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / 'web'
MAIN = ROOT / 'android/app/src/main'
TARGETS = [ROOT / 'ios/Resources/www', MAIN / 'assets/www']
ICON = ROOT / 'design/icon_a_sand_cube.png'
APPICON = ROOT / 'ios/Resources/Assets.xcassets/AppIcon.appiconset/AppIcon.png'
SIZES = {'mdpi':48,'hdpi':72,'xhdpi':96,'xxhdpi':144,'xxxhdpi':192}


def files():
    return [WEB / name for name in ('index.html','app.js','style.css')] + sorted(WEB.glob('engine/*.js')) + sorted(WEB.glob('art/*.png'))


def sync():
    for dest in TARGETS:
        if dest.exists():
            rmtree(dest)
        for src in files():
            out = dest / src.relative_to(WEB)
            out.parent.mkdir(parents=True, exist_ok=True)
            copyfile(src, out)
    if ICON.exists():
        copyfile(ICON, APPICON)
        for density, size in SIZES.items():
            out = MAIN / 'res' / ('mipmap-' + density) / 'ic_launcher.png'
            out.parent.mkdir(parents=True, exist_ok=True)
            if Path('/usr/bin/sips').exists():
                subprocess.run(['sips','-Z',str(size),str(ICON),'--out',str(out)], check=True)
            else:
                from PIL import Image
                Image.open(ICON).convert('RGB').resize((size,size), Image.Resampling.LANCZOS).save(out)
    else:
        raise FileNotFoundError(ICON)


if __name__ == '__main__':
    sync()

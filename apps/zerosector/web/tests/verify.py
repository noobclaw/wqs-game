"""Offline manifest, header and syntax checks. Run from any working directory."""
from PIL import Image
import csv
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess

web = Path(__file__).resolve().parents[1]
assets = web / "assets"
rows = list(csv.DictReader((web.parent / "ASSETS-LICENSE.csv").open(encoding="utf8")))
disk = {p.relative_to(assets).as_posix() for p in assets.rglob("*") if p.is_file()}
manifest = (web / "src/game/assets.js").read_text()
files, _ = json.JSONDecoder().raw_decode(manifest.split("=",1)[1].lstrip())
vendor = {
    "vendor/three.module.min.js": "08fd7545d13d2c7fb65ab691530a802dafefd638596501854f267d0fb13c39e7",
    "vendor/RoomEnvironment.js": "625d0d8ac8690a73799ea0e2c577d6260162e0da97698c4fe9b03715909ac214",
    "vendor/THREE-LICENSE.txt": "4c40a1ef62450b857c3b2aaf294936304cd552d965fbcd9d32d4c5bcf4ba4454"
}
assert set(vendor) == {p.relative_to(web).as_posix() for p in (web / "vendor").rglob("*") if p.is_file()}
assert len(rows) == len(disk) + len(vendor)
for filename, digest in vendor.items():
    assert hashlib.sha256((web / filename).read_bytes()).hexdigest() == digest
    row, = [r for r in rows if r["filename"] == filename]
    assert all(row.values()) and row["license"] == "MIT" and row["attribution_required"] == "Yes"
rows = [r for r in rows if r["filename"] not in vendor]
assert disk == set(files.values()) == {r["filename"] for r in rows}
assert len(rows) == len(disk) == len(files)
pbr = {name for name in disk if name.startswith("pbr/")}
assert len(pbr) == 117
for row in rows:
    original = row["filename"] in pbr
    assert row["license"] == ("Original (Studio PBR)" if original else "CC0 1.0") and row["attribution_required"] == "No"
    assert all(row.values())
    file = assets / row["filename"]
    data = file.read_bytes()
    assert len(data) > 44
    if file.suffix == ".png":
        assert data.startswith(b"\x89PNG\r\n\x1a\n") and data[12:16] == b"IHDR"
        assert data[-8:-4] == b"IEND" and all(int.from_bytes(data[i:i+4],"big") > 0 for i in (16,20))
        if original:
            assert row["source_url"] == "design/studio.mm" and (web.parent / row["source_url"]).is_file()
            with Image.open(file) as img:
                key = file.stem
                assert files[key] == row["filename"]
                expected = ((420,160) if key.startswith("gun_") else
                            (320,200) if key.startswith("portrait_") else
                            (256,256) if key == "enemy_boss" else
                            (192,192) if key.startswith(("op_","enemy_")) else (160,160))
                assert img.size == expected and img.mode == "RGBA", file
                alpha = img.getchannel("A")
                assert alpha.getextrema() == (0,255), file
                x,y,r,b = alpha.getbbox()
                assert min(x,y,img.width-r,img.height-b) > 0, file
                assert alpha.histogram()[255] > 700, file
                assert len(set(img.convert("RGB").getdata())) > 200, file
    elif file.suffix == ".ogg":
        assert data.startswith(b"OggS") and b"vorbis" in data[:80]
    else:
        assert file.suffix == ".wav" and data.startswith(b"RIFF") and data[8:12] == b"WAVE"
modules = [*web.glob("src/**/*.js"), *web.glob("tests/**/*.mjs")]
for path in modules + [web / "index.html", web / "styles.css"]:
    source = path.read_text()
    for filename in re.findall(r'(?:pbr/)?[\w-]+\.(?:png|wav|ogg)\b', source):
        assert filename in disk, (path,filename)
    if path in modules:
        subprocess.run([os.getenv('NODE','node'),'--check',str(path)], check=True)
        for spec in re.findall(r"""from ['"](\.[^'"]+)""",source):
            assert (path.parent / spec).is_file(), spec
plan = json.loads((web / "tests/playtest-plan.json").read_text())
assert len(plan["viewport"]) == 2 and isinstance(plan["touch"],bool) and plan["steps"]
for step in plan["steps"]:
    assert len(step) == 1 and next(iter(step)) in {
        "visible","expectState","capture","click","reload","press","hold","drag"}
assert not (web / ".qa").exists()
print(f"{len(rows)} assets ({len(pbr)} PBR, {len(disk-pbr)} CC0), {len(vendor)} MIT files, {len(modules)} JS modules, {len(plan['steps'])} playtest steps OK")

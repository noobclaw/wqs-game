from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch()
    page=b.new_page(viewport={'width':1080,'height':1440})
    page.goto(Path('tools/cover.html').resolve().as_uri())
    assert page.evaluate('Array.from(document.images).every(x=>x.naturalWidth>0)')
    page.screenshot(path='dist/xhs-store/cover-3x4.png')
    b.close()

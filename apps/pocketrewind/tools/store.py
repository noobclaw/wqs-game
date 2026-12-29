"""Build the two store layouts from the staged game and a live repair view."""
import base64
from pathlib import Path
from playwright.sync_api import sync_playwright

DIST=Path(__file__).resolve().parents[1]/'dist'
OUT=DIST/'xhs-store'
GAME=DIST/'xhs-minitool'

def media(browser):
    OUT.mkdir(exist_ok=True)
    page=browser.new_page(viewport={'width':390,'height':844},device_scale_factor=3)
    page.set_default_timeout(4000)
    page.goto((GAME/'index.html').as_uri())
    def click(key):page.locator(f'[data-action="{key}"]').click()
    for key in ['device:cassette','job:cassette-3','skip','begin','power']:click(key)
    page.wait_for_timeout(1200)
    click('tool:screwdriver')
    for n in range(4):click('screw:'+str(n))
    click('cover');click('tool:solder')
    page.wait_for_timeout(720)
    frame=page.locator('.scene').screenshot()
    scene=base64.b64encode(frame).decode()
    page.close()
    for icon in [True,False]:
        size=1024 if icon else 1080
        page=browser.new_page(viewport=dict(width=size,height=1024 if icon else 1440))
        page.goto((GAME/'shop.css').as_uri())
        page.set_content("""<!doctype html><meta charset="UTF-8"><style>
        *{box-sizing:border-box}body{margin:0;color:#fff2c6;font-family:"Songti SC",serif;text-align:center;
        background:radial-gradient(ellipse at 36% 30%,#ffcf6738,transparent 62%),linear-gradient(#163e31a8,#041c16b5),url(art/mat.webp) center/cover}
        img{position:absolute;object-fit:contain}body:after{content:"";position:absolute;inset:30px;border:5px double #eebc6c99}
        .title{font-size:134px;font-weight:900;padding-top:46px;text-shadow:0 8px #762f19,0 12px 12px #120f0a}
        h2{font-size:46px;letter-spacing:24px;color:#ffd585;margin:8px 0}
        .photo{top:340px;left:50px;width:980px;height:920px;object-fit:cover;object-position:center 55%;border:20px solid #fff4d7;transform:rotate(-3deg);box-shadow:0 18px 52px #0f100a}
        .tag{position:absolute;top:1220px;right:72px;background:#a93e23;border:4px solid #ffb662;font:700 44px system-ui;transform:rotate(-5deg);padding:12px 42px}
        footer{position:absolute;bottom:54px;width:100%;font-weight:800;font-size:48px}
        .tape{position:absolute;background:#f6d89fa8;width:188px;height:68px;left:795px;top:334px;transform:rotate(4deg)}
        .icon{width:1220px;height:1200px;top:-103px;left:-118px;transform:rotate(-10deg);filter:drop-shadow(20px 40px 28px #0d120a)}
        .driver{width:475px;height:475px;bottom:2px;right:-8px;filter:drop-shadow(12px 22px 6px #180d08aa)}
        b{position:absolute;right:102px;top:16px;font-size:185px;color:#ffeb9b;text-shadow:0 0 42px #ffcf45}
        </style>"""+('''<img class="icon" src="art/cassette.webp"><img class="driver" src="art/screwdriver.webp"><b>✦</b>''' if icon else
          f'''<div class="title">复古修复工坊</div><h2>解压物语</h2>
          <img class="photo" src="data:image/png;base64,{scene}"><div class="tape"></div>
          <div class="tag">第 03 号委托 · 卡带机</div><footer>修好一件旧物，收到一封回信</footer>'''))
        page.evaluate('Promise.all(Array.from(document.images,i=>i.decode()))')
        page.screenshot(path=OUT/('icon-1024.png' if icon else 'cover-3x4.png'))
        page.close()

if __name__=='__main__':
    with sync_playwright() as pw:
        b=pw.chromium.launch()
        media(b)
        b.close()

"""Use the Playwright Python environment. All host data and calls are synthetic."""
import base64
import hashlib
import json
import os
from pathlib import Path
import struct
import tempfile
import zipfile
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
DIST=ROOT/'dist'
SHOTS=DIST/'qa-shots'
SHOTS.mkdir(exist_ok=True)
BUILD=json.loads((DIST/'xhs-build.json').read_text())
ZIP=DIST/BUILD['zip']
MOCK=(ROOT/'tools/mock.js').read_text()
errors=[]
external=[]
failed=[]
results=[]
shots=[]
portrait={'width':390,'height':844}
landscape={'width':844,'height':390}


def ok(name):
    assert not errors and not external and not failed,(errors,external,failed)
    results.append(name)
    print(len(results),name,flush=True)


def open_game(sdk=True,clock=False,**opts):
    global p
    if p:p.close()
    p=browser.new_page(viewport=portrait,device_scale_factor=1,has_touch=True,is_mobile=True)
    p.set_default_timeout(5500)
    if clock:p.clock.install()
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    p.on('request',lambda r:external.append(r.url) if not r.url.startswith('file:') else None)
    p.on('requestfailed',lambda r:failed.append([r.url.split('/')[-1],r.failure]))
    p.context.set_offline(True)
    if sdk:p.add_init_script('window.qaOptions='+json.dumps(opts)+';'+MOCK)
    p.goto(url)
    wait('#home,#game')


def wait(sel):
    p.wait_for_selector(sel)


def tap(*buttons):
    for key in buttons:p.locator('#'+key).tap()


def js(expr):
    return p.evaluate(expr)


def calls(key):
    return p.evaluate('key=>calls.filter(c=>c.key===key)',key)


def saved():
    return js('store()') or {}


def text(sel):
    return p.locator(sel).inner_text()


def size(raw):
    assert raw.startswith(b'\x89PNG')
    return struct.unpack('>II',raw[16:24])


def shot(name):
    path=SHOTS/(name+'.png')
    raw=p.screenshot(path=path,full_page=False)
    assert size(raw)==(390,844) and len(raw)>20000
    assert js('document.documentElement.scrollWidth')==390
    shots.append(path.name)


def drop(move):
    tap('slot-'+str(move//100))
    box=p.locator('#board').bounding_box()
    p.touchscreen.tap(box['x']+box['width']*(move%100)/96,box['y']+box['height']*.53)


def win():
    tap('chapters','chapter-1','level-1')
    drop(48)
    wait('#summary')


def gift(n):
    d=saved()
    assert [d.get(k,0) for k in ['magnet','vortex','leveler']]==[n,n,n],d.keys()
    if n:assert d['star']


def switch(hidden):
    p.evaluate("""h=>{Object.defineProperty(document,'hidden',{configurable:true,value:h})
    document.dispatchEvent(new Event('visibilitychange'))}""",hidden)


def event(key):
    p.evaluate("k=>window.dispatchEvent(new Event(k))",key)


def ring():
    wait('#ring')
    rect=p.locator('#ring').bounding_box()
    assert abs(rect['x']+rect['width']/2-(p.viewport_size['width']-84))<1
    assert abs(rect['y']+rect['height']/2-(61 if p.viewport_size['height']>500 else 27))<1
    assert js("getComputedStyle(document.querySelector('#arrow svg')).pointerEvents")== 'none'


def run():
    open_game(asyncVersion=True)
    assert js('document.documentElement.lang')=='zh-Hans'
    assert len(calls('getLaunchOptions'))==1
    assert p.locator('#more').bounding_box()['x']+p.locator('#more').bounding_box()['width']<282
    assert p.locator('header').bounding_box()['y']>=79
    assert js('document.body.scrollHeight')<=844
    assert text('#comment')=='评论区晒战报' and text('#note')=='发图文笔记'
    shot('01-home')
    ok('离线冷启、中文、异步版本、胶囊与首页分享入口')
    tap('chapters')
    for i in range(1,6):
        tap('chapter-'+str(i))
        assert [int(n) for n in p.locator('.levels button:enabled').all_inner_texts()]==list(range(i*20-19,i*20+1))
    shot('02-chapters')
    tap('level-100')
    for move in [23,78,16,83,23,74,26]:
        drop(move)
        wait('#game[data-phase=idle]')
    assert '变色棱晶' in text('.location')
    tap('slot-1')
    shot('03-prisms')
    cover(p.locator('#game').screenshot())
    tap('undo','undo','undo','undo')
    assert '21' in text('#metrics'),text('#metrics')
    for _ in range(10):tap('restart')
    assert '24' in text('#metrics')
    tap('pause','leave','palette')
    assert p.locator('#colors .row').count()==5
    tap('theme-4','settings','colorblind','back','gallery')
    assert p.locator('.collection canvas').count()==10
    tap('leave','daily')
    assert p.locator('#archive .panel').count()==30
    p.locator('#archive .panel').first.tap()
    assert '每日挑战' in text('.location')
    tap('pause','leave','play','skip')
    assert '得分' in text('#metrics')
    tap('pause','leave')
    ok('100 关、四次撤销、十次重开、5 配色、色盲、10 沙瓶、每日和无尽')
    open_game()
    win()
    assert saved()['completed']==[1] and saved()['report']['score']==1344
    assert calls('submitScore')[0]['arg']=={'board':1,'score':1344}
    assert len(calls('model'))==2 and '心也慢了' in text('#poem')
    assert text('.remind')=='作者主页还有更多免下载小游戏，点右上角可关注追更'
    assert len(calls('setCloseRetentionEnabled'))==1
    shot('04-victory')
    wait('#guideSheet')
    ring()
    shot('05-follow')
    assert saved()['guideSeen']
    tap('later','preview')
    assert js('Array.from(document.querySelectorAll("#print canvas"),c=>[c.width,c.height])')==[[1080,1440]]
    shot('06-report')
    tap('close','next')
    assert '· 2' in text('.location')
    tap('pause','leave')
    p.reload()
    wait('#home')
    assert '1 / 100' in text('#chapters')
    win()
    p.wait_for_timeout(1600)
    assert not p.locator('#guideSheet').count()
    ok('触控通关、结算、战报预览、AI 本地回退、重启恢复与首局仅弹一次')
    open_game(clock=True,rankErrors=[2002])
    tap('rank')
    assert '正在' in text('#mine')
    wait('#scores .row')
    assert len(calls('getRankList'))==2 and calls('getRankList')[1]['t']-calls('getRankList')[0]['t']>=495
    assert calls('getRankList')[0]['arg']=={'board':1,'period':'day'}
    assert '第 8 名' in text('#mine') and '潮汐来信' in text('#scores')
    shot('07-ranking')
    tap('week')
    assert '500+' in text('#mine')
    tap('all')
    assert '本期暂无成绩' in text('#mine')
    tap('day')
    assert len(calls('getRankList'))==4 and '潮汐来信' not in text('#scores')
    tap('close')
    before=js('Date.now()')
    p.clock.fast_forward(46000)
    assert js('Date.now()')-before>=46000
    tap('rank')
    wait('#scores .row')
    assert len(calls('getRankList'))==5,calls('getRankList')
    tap('close','settings','sound')
    assert '潮汐来信' not in js("JSON.stringify(sessionStorage)")
    open_game(my='NOT_PARTICIPATING',empty=True)
    tap('rank')
    assert '未参与' in text('#mine') and '还没有成绩' in text('#scores')
    ok('日周总榜、2002 退避、四状态、空榜、45 秒分榜缓存、昵称不留存')
    open_game(rankErrors=[1005])
    tap('rank')
    p.locator('#rank').wait_for(state='hidden')
    assert not p.locator('#boards').count()
    open_game(clock=True,rankErrors=[2009])
    tap('rank','againRank')
    assert len(calls('getRankList'))==1
    p.clock.fast_forward(61000)
    tap('againRank')
    wait('#scores .row')
    assert len(calls('getRankList'))==2
    ok('1005 隐藏与 2009 降频恢复')
    open_game(clock=True,outcomes=[{'cancelled':True,'routed':True},{'errMsg':'postNote:ok','data':{'cancel':True}},'reject',{'draft':True,'routed':True},'slow'])
    tap('comment','note','note','comment')
    gift(0)
    assert saved()['shareRewardCount']==0
    tap('note','comment')
    assert len(calls('interactionOpenApi'))==2
    p.wait_for_function('store().shareRewardCount===1')
    tap('comment','note','comment')
    gift(6)
    assert saved()['shareRewardCount']==3 and len(calls('interactionOpenApi'))==4
    note=calls('postNote')[-1]['arg']
    comment=calls('interactionOpenApi')[-1]['arg']['payload']
    assert note['pageType']=='photo_publish' and note['mediaInfo']['image_resources']==[{'url':'local-card.png'}]
    assert comment['action']=='post_comment' and comment['media_bean'][0]['cover_image_url']=='local-card.png'
    assert len(comment['miniToolSnapshotInfo'].encode())<=2048
    assert size(base64.b64decode(js('lastImage').split(',')[1]))==(1080,1440)
    assert '领满' in text('#toast')
    p.clock.fast_forward(61000)
    assert js('cloudRecord().shareRewardCount')==3
    assert len(calls('addCloudStorage'))==1 and len(calls('updateCloudStorage'))==1
    assert js('new Blob([JSON.stringify(cloudRecord())]).size')<=65536
    p.clock.fast_forward(86400000)
    tap('comment')
    assert saved()['shareRewardCount']==1
    gift(8)
    ok('评论与图文载荷、取消/失败/草稿/并发、3 次上限、跨日、云合并写')
    open_game(clock=True,outcomes=['hang'])
    tap('comment')
    p.clock.fast_forward(16000)
    gift(0)
    tap('note')
    gift(2)
    open_game(version=9480)
    tap('comment')
    assert len(calls('saveImageToPhotosAlbum'))==1 and '贴图' in text('#toast')
    gift(0)
    open_game(missing='interactionOpenApi',reject='saveImageToPhotosAlbum')
    tap('comment')
    wait('#print')
    gift(0)
    open_game(sdk=False)
    tap('note')
    wait('#print')
    assert not p.locator('#tip,#rank').count()
    tap('close','chapters','level-1')
    wait('#board')
    ok('接口超时释放、低版本保存、相册拒绝、普通浏览器预览与免费开局')
    open_game(ai=True)
    win()
    assert '星光' in text('#poem')
    tap('comment','note')
    gift(4)
    snap=calls('interactionOpenApi')[0]['arg']['payload']['miniToolSnapshotInfo']
    assert json.loads(snap)=={'level':1,'seed':1,'mode':'puzzle'}
    open_game(snapshot=snap)
    assert '经典沙丘 · 1' in text('.location')
    gift(0)
    open_game(snapshot='{"level":101,"seed":1,"mode":"puzzle"}')
    wait('#home')
    open_game(snapshot='{"level":1,"seed":999,"mode":"puzzle"}')
    wait('#home')
    ok('结算双分享、AI 备用模型、关卡快照回流与非法种子拦截')
    open_game(clock=True)
    tap('follow')
    ring()
    event('blur');p.clock.fast_forward(1000);event('focus')
    gift(0)
    event('blur');p.clock.fast_forward(1250);event('focus')
    gift(2)
    assert p.locator('#claim').is_disabled()
    event('blur');p.clock.fast_forward(1600);event('focus')
    tap('later','follow')
    gift(2)
    p.reload()
    wait('#home')
    tap('follow')
    assert p.locator('#claim').is_disabled()
    gift(2)
    ok('关注失焦短返不发、长返到账、重复切回与重启防重')
    open_game(clock=True)
    tap('follow')
    switch(True);p.clock.fast_forward(1250);switch(False)
    gift(2)
    open_game(clock=True)
    tap('follow')
    event('blur');tap('later');p.clock.fast_forward(1300);event('focus')
    gift(0)
    tap('follow')
    event('blur');p.clock.fast_forward(1300);tap('claim');event('focus')
    gift(2)
    p.clock.fast_forward(61000)
    p.wait_for_function('cloudRecord()?.followGiftClaimed')
    assert js('cloudRecord().followGiftClaimed')
    claimed=js('cloudRecord()')
    open_game(cloud=claimed)
    tap('follow')
    assert p.locator('#claim').is_disabled()
    ok('隐藏切回、蒙层关闭、手领与切回竞争、云端领取锁')
    open_game(clock=True)
    tap('follow')
    assert p.locator('#code').get_attribute('placeholder')=='输入作者主页获取的兑换码'
    for val,num in [('no',0),('liuSha2026',2),('LIUSHA2026',2),('xhs2026',4)]:
        p.fill('#code',val)
        tap('redeem')
        gift(num)
        assert 'LIUSHA2026' not in text('body').upper() and 'XHS2026' not in text('body').upper()
    tap('claim')
    gift(6)
    p.clock.fast_forward(61000)
    c=js('cloudRecord()')
    assert len(c['redeemedCodes'])==2
    open_game(cloud=c)
    tap('follow')
    p.fill('#code','xhs2026')
    tap('redeem')
    gift(6)
    assert saved()['redeemedCodes']==c['redeemedCodes']
    open_game(local=saved(),cloudError=1006)
    tap('follow')
    assert p.locator('#claim').is_disabled()
    p.fill('#code','LIUSHA2026')
    tap('redeem')
    gift(6)
    tap('later','chapters','level-1','vortex')
    assert saved()['vortex']==5
    tap('undo')
    gift(6)
    ok('双码独立、无效及大小写去重、云恢复、充能实用和撤销返还')
    open_game(readError=True)
    tap('settings','sound')
    assert not calls('setStorage') and not calls('addCloudStorage')
    open_game(local='{bad')
    tap('settings','music')
    assert not calls('setStorage')
    open_game(cloudError=1006)
    tap('settings','colorblind')
    assert saved()['colorblind'] and not calls('addCloudStorage') and not p.locator('#toast').is_visible()
    p.reload()
    wait('#home')
    tap('settings')
    assert p.locator('#colorblind .on').count()==1
    open_game(local={'schemaVersion':1,'bestScore':101,'completedRuns':1,'unlockedLevels':21})
    assert saved()['completed']==[20] and saved()['gallery']==[1] and saved()['bestScore']==101
    open_game(local=claimed,cloud=c)
    assert saved()['followGiftClaimed'] and len(saved()['redeemedCodes'])==2
    ok('读错不覆写、云 1006 静默降级、本地重启、旧档迁移和双端合并')
    open_game(version=9532)
    assert not p.locator('#tip').count()
    win()
    assert not calls('setCloseRetentionEnabled') and not calls('setKeepScreenOn')
    open_game(version=9533)
    tap('tip')
    assert len(calls('rewardAuthor'))==1 and not calls('setCloseRetentionEnabled')
    gift(0)
    win()
    assert calls('setCloseRetentionEnabled')[0]['arg']=={'enabled':True}
    gift(0)
    open_game(asyncVersion=True,timeout=True)
    assert not p.locator('#tip,#rank').count() and not calls('getStorage')
    ok('9533 双侧赞赏与挽留门控、无权益、版本超时')
    open_game()
    tap('more')
    assert p.locator('.family>div').count()==10 and '当前在玩' in text('#family')
    shot('08-family')
    tap('toAuthor')
    ring()
    p.set_viewport_size(landscape)
    p.wait_for_function('document.querySelector("#ring").getBoundingClientRect().x>700')
    ring()
    tap('later','chapters','level-1')
    for w,h in [(844,390),(390,844),(1280,720),(1024,600),(360,640)]:
        p.set_viewport_size(dict(width=w,height=h))
        p.wait_for_timeout(175)
        for selector in ['#board','#tools','#tray','#more','#game header']:
            b=p.locator(selector).bounding_box()
            assert b['x']>=-1 and b['y']>=-1 and b['y']+b['height']<=h+1 and b['x']+b['width']<=w+1,(selector,b,w,h)
    open_game(separate=True)
    assert p.locator('#more').bounding_box()['y']>80
    tap('follow')
    assert not p.locator('#ring').count()
    ok('全家桶 10 款、转主页、横竖屏旋转、五尺寸、分散按钮和箭头定位')
    open_game()
    assert js("document.querySelectorAll('audio').length")==10
    js('''() => {
      const real=HTMLMediaElement.prototype.play
      window.attempts=0
      HTMLMediaElement.prototype.play=function(){
        if(this.id==='bgm'&&++attempts<5)return Promise.reject(Error('blocked'))
        return real.call(this)
      }
    }''')
    for i,name in enumerate(['touchstart','touchend','pointerdown','click']):
        p.evaluate("k=>document.body.dispatchEvent(new Event(k,{bubbles:true}))",name)
        assert js('attempts')==i+1 and js("document.querySelector('#bgm').paused")
    p.keyboard.press('Enter')
    p.wait_for_function('!document.querySelector("#bgm").paused')
    tap('settings','track')
    assert js('document.querySelector("#bgm").src.endsWith("/wind.mp3")')
    event('pagehide')
    assert js('Array.from(document.querySelectorAll("audio")).every(a=>a.paused)')
    event('pageshow')
    p.wait_for_function('!document.querySelector("#bgm").paused')
    tap('music','sound')
    event('pagehide');event('pageshow')
    assert js('Array.from(document.querySelectorAll("audio")).every(a=>a.paused)')
    p.reload()
    wait('#home')
    tap('chapters','level-1')
    assert js('document.querySelector("#bgm").paused')
    assert calls('setKeepScreenOn')[-1]['arg']['keepScreenOn']
    drop(48)
    switch(True)
    assert not calls('setKeepScreenOn')[-1]['arg']['keepScreenOn']
    before=js('document.querySelector("#board").toDataURL()')
    p.wait_for_timeout(350)
    assert before==js('document.querySelector("#board").toDataURL()')
    switch(False)
    wait('#summary')
    assert not calls('setKeepScreenOn')[-1]['arg']['keepScreenOn']
    events=js("calls.filter(c=>c.key.startsWith('vibrate'))")
    assert events[-1]['key']=='vibrateLong' and all(b['t']-a['t']>=60 for a,b in zip(events,events[1:]))
    ok('10 通道播放、换曲、静音保持、后台停帧续帧、常亮释放与振动节流')
    open_game()
    tap('chapters','chapter-3','level-44')
    for move in [50,20,17]:
        drop(move)
        wait('#game[data-phase=idle]')
    drop(250)
    wait('#game.aurora')
    p.wait_for_function("document.querySelector('#combo')?.textContent.includes('×4')")
    shot('09-aurora')
    wait('#summary')
    assert saved()['report']['combo']==4 and saved()['report']['score']==7474
    assert saved()['gallery']==[6,7,8]
    assert all(not x['arg'] or x['arg']['type'] in ('light','medium','heavy') for x in calls('vibrateShort'))
    assert any(x['arg']['type']=='heavy' for x in calls('vibrateShort'))
    ok('冰壳解冻、真实落块 ×4 极光沙瀑、7474 分与 3 个沙瓶解锁')
    open_game()
    tap('chapters','level-1')
    for move in [148,79,248]:
        drop(move)
        wait('#game[data-phase=idle],#summary')
    wait('#summary')
    assert saved()['completed']==[] and '本局结束' in text('#summary')
    tap('retry')
    assert '3' in text('#metrics')
    assert len(shots)==9
    assert all(-17<=v<=-15 for v in BUILD['audio'].values())
    assert not external and not errors and not failed
    ok('失败重试、离线资源完整、零外网请求、零页面与控制台错误')

def cover(raw):
    art=base64.b64encode((ROOT/'web/art/coast.png').read_bytes()).decode()
    game=base64.b64encode(raw).decode()
    page=browser.new_page(viewport=dict(width=1080,height=1440))
    page.context.set_offline(True)
    page.set_content("""<!doctype html><meta charset="utf-8"><style>
    body{margin:0;background:linear-gradient(145deg,#234d4b,#142732 88%);color:#fff7e6;font:600 39px 'PingFang SC',sans-serif}
    #art{width:100%;display:block;mask-image:linear-gradient(black 80%,transparent 100%)}
    #game{position:absolute;right:53px;bottom:67px;width:463px;border-radius:42px;border:8px solid #f4e6c8;background:#17282f;box-shadow:0 22px 50px #0006;padding:18px 2px}
    section{position:absolute;left:66px;bottom:138px}
    h1{font:900 107px/1.18 'Songti SC',serif;margin:50px 0;letter-spacing:1px}
    b{color:#ffcf88}
    span{background:#f4c081;padding:14px 32px;border-radius:60px;color:#243c3e;font-size:33px;letter-spacing:6px}
    p{margin:0;line-height:1.65;color:#cce6df;letter-spacing:4px}
    </style><img id="art" src="data:image/png;base64,"""+art+""""><img id="game" src="data:image/png;base64,"""+game+"""">
    <section><span>100 关 · 无倒计时</span><h1>禅意流沙<br><b>解压拼图</b></h1><p>方块落下，细沙流动<br>让同色沙连起两岸</p></section>""")
    image=page.screenshot(path=DIST/'xhs-store/cover-3x4.png')
    assert size((DIST/'xhs-store/icon-1024.png').read_bytes())==(1024,1024)
    assert size(image)==(1080,1440) and len(image)<10*1024*1024
    page.close()

with tempfile.TemporaryDirectory(dir=DIST) as temp, sync_playwright() as pw:
    assert hashlib.sha256(ZIP.read_bytes()).hexdigest()==BUILD['sha256']
    with zipfile.ZipFile(ZIP) as z:
        assert z.testzip() is None and z.namelist()==BUILD['manifest']
        for n in z.namelist():assert z.read(n)==(DIST/'xhs-minitool'/n).read_bytes()
        z.extractall(temp)
    url=(Path(temp)/'index.html').as_uri()
    p=None
    browser=pw.chromium.launch()
    try:run()
    except Exception:
        print('errors',errors,external,failed)
        if p:p.screenshot(path=DIST/'failure.png')
        raise
    finally:browser.close()
    assert len(results)==17
    report=dict(sha256=BUILD['sha256'],browser=browser.version,viewport=portrait,checks=results,shots=shots,
                pageErrors=errors,external=external,failed=failed,deviceTests='not_run')
    (DIST/'qa-results.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
    print('17/17 PASS',report['sha256'])
